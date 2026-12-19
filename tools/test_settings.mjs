// Run with node --test tools/test_settings.mjs. Render the JSX as plain objects
// so the test needs neither Steam nor a connection to a real RomM server.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

function fixture() {
  const source = readFileSync(new URL("../src/Rows.tsx", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source + "\nexport { Group, RommRow };", {
    fileName: "Rows.tsx",
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const element = (type, props) => ({ type, props });
  const calls = { disconnects: 0, modal: null };
  const modules = {
    "react/jsx-runtime": { jsx: element, jsxs: element },
    react: { useEffect() {}, useState: (value) => [value, () => {}] },
    "@decky/ui": { showModal: (modal) => { calls.modal = modal; }, ConfirmModal: "confirm" },
    "./i18n": { t: { unlinkWarning: "Pair again" } },
    "./romm": { useRomm: () => "linked", unlinkRomm: () => { calls.disconnects++; } },
  };
  const rows = {};
  new Function("exports", "require", outputText)(rows, (name) => modules[name] ?? {});
  return { ...rows, calls };
}

test("a collapsed group removes its actions from Steam's navigation tree", () => {
  const { Group } = fixture();
  const action = { type: "button" };
  const render = (expanded) => Group({ title: "Connection", expanded, children: action });
  const mounted = (node) => node === action || (Array.isArray(node)
    ? node.some(mounted) : !!node?.props && mounted(node.props.children));
  assert.equal(mounted(render("")), false);
  assert.equal(mounted(render("Connection")), true);
  assert.equal(mounted(render("Library")), false);
});

test("opening the disconnect dialog does not remove a pairing", () => {
  const { RommRow, calls } = fixture();
  const button = RommRow({ games: true }).props.children;
  button.props.onClick();
  assert.equal(calls.disconnects, 0);
  assert.equal(calls.modal.type, "confirm");
  assert.ok(calls.modal.props.strDescription);
  calls.modal.props.onOK();
  assert.equal(calls.disconnects, 1);
});
