// Finds text a person would read in the app's source: JSX text, and string literals that look like words.
// Used by shared/src/i18n.test.ts (nothing may bypass t()) and by the one-off codemod that wrapped them.
import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';

export const SHARED_TEXT = ['attention', 'calendar', 'numbers', 'alerts'].map(n => `shared/src/${n}.ts`);
const TECH_ATTR = /^(className|style|type|name|role|key|to|href|id|autoComplete|inputMode|accept|rel|target|viewBox|value|defaultValue|data-v|lang|method|form|htmlFor|textAnchor|fill|stroke|transform|points|popover|popoverTarget|aria-haspopup|aria-current|aria-live)$/;
const TECH_CALL = /^(querySelector|querySelectorAll|closest|getItem|setItem|removeItem|addEventListener|removeEventListener|dispatchEvent|setAttribute|removeAttribute|getAttribute|createElement|collection|doc|where|orderBy|ref|httpsCallable|matchMedia|Event|CustomEvent|navigate|nav|getElementById|test|replace|split|startsWith|endsWith|includes|padStart|t|log|warn|error|new|require|import|toLocaleString|toLocaleDateString|Intl|Set|get|has|delete|setProperty|key)$/;

export const isWords = s => /[A-Za-z]{2}/.test(s) && (/[A-Za-z]{2,}\s+[A-Za-z]/.test(s) || /^\W*[A-Z][a-z]/.test(s)) && !/^[\w-]+\/[\w./-]+$/.test(s) && !/^(var\(|#|\.|\[|--)/.test(s);

export function sourceFiles(root = '.') {
  const out = [];
  const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(p) && !/\.test\.|\.d\.ts$|Components\.tsx$|Facade\.tsx$/.test(p)) out.push(p); } };
  walk(path.join(root, 'app/src'));
  return [...out, ...SHARED_TEXT.map(f => path.join(root, f))];
}

const calleeName = c => (ts.isIdentifier(c.expression) ? c.expression.text : ts.isPropertyAccessExpression(c.expression) ? c.expression.name.text : '');

/** Literal and JSX text nodes holding words, outside t() and technical places. */
export function visible(sf) {
  const found = [];
  const text = sf.getFullText();
  const skipLine = n => { const ls = sf.getLineStarts(), l = sf.getLineAndCharacterOfPosition(n.getStart(sf)).line; return /i18n-skip/.test(text.slice(ls[l], ls[l + 1] ?? text.length)) || (l > 0 && /i18n-skip-next/.test(text.slice(ls[l - 1], ls[l]))); };
  const technical = n => {
    for (let p = n.parent, c = n; p; c = p, p = p.parent) {
      if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isTypeNode(p) || ts.isLiteralTypeNode?.(p)) return true;
      if (ts.isCallExpression(p) && p.arguments.includes(c) && TECH_CALL.test(calleeName(p))) return true;
      if (ts.isNewExpression(p) && ts.isIdentifier(p.expression) && TECH_CALL.test(p.expression.text)) return true;
      if (ts.isBinaryExpression(p) && /^(===|!==|==|!=|in)$/.test(p.operatorToken.getText(sf))) return true;
      if (ts.isCaseClause(p) && p.expression === c) return true;
      if (ts.isElementAccessExpression(p) && p.argumentExpression === c) return true;
      if ((ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p) || ts.isEnumMember(p)) && p.name === c) return true;
      if (ts.isJsxAttribute(p)) return TECH_ATTR.test(p.name.getText(sf));
      if (ts.isTaggedTemplateExpression(p)) return true;
      if (ts.isFunctionLike(p) || ts.isSourceFile(p)) return false;
    }
    return false;
  };
  const visit = n => {
    if (ts.isJsxText(n)) { if (/[A-Za-z]{2}/.test(n.text) && !skipLine(n)) found.push(n); return; }
    if (ts.isCallExpression(n) && calleeName(n) === 't' && ts.isIdentifier(n.expression)) { n.arguments.slice(1).forEach(visit); return; }
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) { if (isWords(n.text) && !technical(n) && !skipLine(n)) found.push(n); return; }
    if (ts.isTemplateExpression(n)) {
      const lit = [n.head.text, ...n.templateSpans.map(s => s.literal.text)].join(' ');
      // a template carries prose around its values ("${code} added"), so one real word is enough
      if ((isWords(lit) || (/\b[a-z]{3,}\b/i.test(lit) && !/[/=]/.test(lit))) && !technical(n) && !skipLine(n)) { found.push(n); return; }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return found;
}

export const parse = f => ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

/** Every literal key passed to t() in a file. */
export function keys(sf) {
  const out = [];
  const visit = n => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 't' && n.arguments[0] && (ts.isStringLiteral(n.arguments[0]) || ts.isNoSubstitutionTemplateLiteral(n.arguments[0]))) out.push(n.arguments[0].text);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
