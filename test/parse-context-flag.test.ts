/**
 * Unit tests for parseContextFlag / resolveContextBudget.
 *
 * Run with: npm test   (node --test test/)
 */

import test from "node:test";
import assert from "node:assert/strict";

import {
	DEFAULT_CONTEXT_BUDGET,
	parseContextFlag,
	resolveContextBudget,
} from "../extensions/prompt-expander.ts";

const ENV_VAR = "EXPAND_INHERIT_CONTEXT";

// Hermetic: never inherit a mode from the shell.
delete process.env[ENV_VAR];
delete process.env.EXPAND_CONTEXT_BUDGET;

/** Run `body` with a known value for EXPAND_INHERIT_CONTEXT, restored afterwards. */
function withEnv(value, body) {
	const had = Object.hasOwn(process.env, ENV_VAR);
	const previous = process.env[ENV_VAR];
	if (value === undefined) delete process.env[ENV_VAR];
	else process.env[ENV_VAR] = value;
	try {
		return body();
	} finally {
		if (had) process.env[ENV_VAR] = previous;
		else delete process.env[ENV_VAR];
	}
}

test("parseContextFlag: flag at the start", () => {
	withEnv(undefined, () => {
		const parsed = parseContextFlag("--no-context add dark mode");
		assert.equal(parsed.contextMode, "none");
		assert.equal(parsed.inheritContext, false);
		assert.equal(parsed.explicit, true);
		assert.equal(parsed.idea, "add dark mode");
	});
});

test("parseContextFlag: flag in the middle", () => {
	withEnv(undefined, () => {
		const parsed = parseContextFlag("add --context a dark mode toggle");
		assert.equal(parsed.contextMode, "compacted");
		assert.equal(parsed.explicit, true);
		assert.equal(parsed.idea, "add a dark mode toggle");
	});
});

test("parseContextFlag: flag at the end", () => {
	withEnv(undefined, () => {
		const parsed = parseContextFlag("add dark mode --full-context");
		assert.equal(parsed.contextMode, "full");
		assert.equal(parsed.inheritContext, true);
		assert.equal(parsed.explicit, true);
		assert.equal(parsed.idea, "add dark mode");
	});
});

test("parseContextFlag: --full-context wins over every other flag", () => {
	withEnv("0", () => {
		assert.equal(parseContextFlag("--no-context --full-context x").contextMode, "full");
		assert.equal(parseContextFlag("--context --full-context x").contextMode, "full");
		assert.equal(parseContextFlag("--full-context --no-context x").contextMode, "full");
	});
});

test("parseContextFlag: --no-context beats --context", () => {
	withEnv(undefined, () => {
		assert.equal(parseContextFlag("--no-context --context x").contextMode, "none");
	});
});

test("parseContextFlag: near-miss tokens are preserved, not treated as flags", () => {
	withEnv(undefined, () => {
		for (const token of ["--context-only", "--no-context=true", "--no-contextx", "--full-contexts"]) {
			const parsed = parseContextFlag(`refactor ${token} please`);
			assert.equal(parsed.explicit, false, `${token} should not be a flag`);
			assert.equal(parsed.contextMode, "compacted", `${token} should not change the mode`);
			assert.ok(parsed.idea.includes(token), `${token} should survive in the idea`);
		}
	});
});

test("parseContextFlag: default mode is compacted with no flags and no env", () => {
	withEnv(undefined, () => {
		const parsed = parseContextFlag("add dark mode");
		assert.equal(parsed.contextMode, "compacted");
		assert.equal(parsed.inheritContext, false);
		assert.equal(parsed.explicit, false);
	});
});

test("parseContextFlag: env var values", () => {
	const cases = [
		["0", "none"],
		["false", "none"],
		["no", "none"],
		["NO", "none"],
		[" 0 ", "none"],
		["1", "compacted"],
		["true", "compacted"],
		["yes", "compacted"],
		["", "compacted"],
		["   ", "compacted"],
		["garbage", "compacted"],
		["maybe", "compacted"],
		["-1", "compacted"],
	];
	for (const [value, expected] of cases) {
		withEnv(value, () => {
			const parsed = parseContextFlag("add dark mode");
			assert.equal(parsed.contextMode, expected, `EXPAND_INHERIT_CONTEXT=${JSON.stringify(value)}`);
			assert.equal(parsed.explicit, false);
		});
	}
});

test("parseContextFlag: an explicit flag beats the env var", () => {
	withEnv("0", () => {
		assert.equal(parseContextFlag("--context x").contextMode, "compacted");
		assert.equal(parseContextFlag("--full-context x").contextMode, "full");
	});
	withEnv("1", () => {
		assert.equal(parseContextFlag("--no-context x").contextMode, "none");
	});
});

test("parseContextFlag: empty and whitespace-only args", () => {
	withEnv(undefined, () => {
		assert.equal(parseContextFlag("").idea, "");
		assert.equal(parseContextFlag("   ").idea, "");
		assert.equal(parseContextFlag("--no-context").idea, "");
		assert.equal(parseContextFlag("--no-context").contextMode, "none");
	});
});

test("parseContextFlag: args-vs-editor-draft precedence is driven by `explicit`", () => {
	// Mirrors the rule in the command handler: the draft only gets a say when the
	// command args carried no flag of their own.
	withEnv(undefined, () => {
		const args = parseContextFlag("--no-context ship it");
		const draft = parseContextFlag("--full-context something else");
		let mode = args.contextMode;
		if (!args.explicit) mode = draft.contextMode;
		assert.equal(mode, "none", "an explicit arg flag outranks the draft");
		assert.equal(args.idea, "ship it", "the draft does not replace an idea already given");

		const emptyArgs = parseContextFlag("");
		assert.equal(emptyArgs.explicit, false);
		let draftMode = emptyArgs.contextMode;
		if (!emptyArgs.explicit) draftMode = draft.contextMode;
		assert.equal(draftMode, "full", "with no arg flag the draft decides");
	});
});

test("resolveContextBudget: default and explicit override", () => {
	withEnv(undefined, () => {
		assert.equal(resolveContextBudget(), DEFAULT_CONTEXT_BUDGET);
		assert.equal(resolveContextBudget(1234), 1234);
		assert.equal(resolveContextBudget(0), DEFAULT_CONTEXT_BUDGET);
		assert.equal(resolveContextBudget(-5), DEFAULT_CONTEXT_BUDGET);
		assert.equal(resolveContextBudget(Number.NaN), DEFAULT_CONTEXT_BUDGET);
		assert.equal(resolveContextBudget(99.9), 99);
	});
});

test("resolveContextBudget: EXPAND_CONTEXT_BUDGET override", () => {
	withEnv(undefined, () => {
		process.env.EXPAND_CONTEXT_BUDGET = "500";
		try {
			assert.equal(resolveContextBudget(), 500);
		} finally {
			delete process.env.EXPAND_CONTEXT_BUDGET;
		}
	});
});

test("resolveContextBudget: garbage in EXPAND_CONTEXT_BUDGET falls back to the default", () => {
	for (const value of ["", "   ", "abc", "-1", "0", "1e4", "20k", "12.5", "NaN", "Infinity", "99999999999999999999abc"]) {
		withEnv(undefined, () => {
			process.env.EXPAND_CONTEXT_BUDGET = value;
			try {
				assert.equal(resolveContextBudget(), DEFAULT_CONTEXT_BUDGET, `EXPAND_CONTEXT_BUDGET=${JSON.stringify(value)}`);
			} finally {
				delete process.env.EXPAND_CONTEXT_BUDGET;
			}
		});
	}
});

test("resolveContextBudget: an explicit budgetChars beats the env var", () => {
	withEnv(undefined, () => {
		process.env.EXPAND_CONTEXT_BUDGET = "500";
		try {
			assert.equal(resolveContextBudget(4096), 4096);
		} finally {
			delete process.env.EXPAND_CONTEXT_BUDGET;
		}
	});
});