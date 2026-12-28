'use strict';
/**
 * ESLint plugin for SantyCSS class names  —  santycss/eslint
 *
 *   // eslint.config.js
 *   import santycss from 'santycss/eslint';
 *   export default [santycss.configs.recommended];
 *
 * santycss/valid-class checks className="…" / class="…" in JSX and TSX, Vue
 * templates (with vue-eslint-parser) and the strings inside cn(), clsx(),
 * cva(), tv(), twMerge() and classNames():
 *
 *   - deprecated aliases (add-padding-24): reported, and `--fix` renames them
 *   - unknown variants (hover:shadow-lg): reported with the right one
 *   - typos of SantyCSS names (paddng-24): reported with the closest names
 *
 * Names built at runtime (`padding-${n}`) are skipped, and so are classes that
 * don't resemble a SantyCSS name, since those are usually your own CSS.
 * Options: { strict: true } reports every unknown class; ignore: ['regex', …].
 * For plain HTML files use `npx santycss validate`.
 */
const HELPERS = new Set(['cn', 'clsx', 'classnames', 'classNames', 'cx', 'cva', 'tv', 'twMerge']);

const rule = {
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: { description: 'Require valid, current SantyCSS class names' },
    schema: [{
      type: 'object',
      properties: { strict: { type: 'boolean' }, ignore: { type: 'array', items: { type: 'string' } } },
      additionalProperties: false,
    }],
    messages: { invalid: '{{message}}' },
  },
  create(context) {
    const tools = require('../../lib/tools');
    const options = context.options[0] || {};
    const ignore = (options.ignore || []).map(p => new RegExp(p));
    const source = context.sourceCode || context.getSourceCode();
    const seen = new Set();

    /** Check the class list in source text from `start` to `end`. */
    function check(node, start, end, cutLeft, cutRight) {
      const text = source.text.slice(start, end);
      for (const m of text.matchAll(/\S+/g)) {
        const at = start + m.index;
        const cls = m[0];
        // Glued to a ${…}, an escape, or template syntax: not a whole name.
        if ((cutLeft && m.index === 0) || (cutRight && m.index + cls.length === text.length)) continue;
        if (/^-|[-:]$|[\\{}<>$]/.test(cls) || seen.has(at) || ignore.some(re => re.test(cls))) continue;
        seen.add(at);
        const r = tools.validate(cls);
        if (r.status === 'valid') continue;
        if (r.status === 'unknown' && !options.strict && !r.likelyTypo) continue;
        const range = [at, at + cls.length];
        context.report({
          loc: { start: source.getLocFromIndex(range[0]), end: source.getLocFromIndex(range[1]) },
          messageId: 'invalid',
          data: { message: r.message },
          // Same CSS under the new name, so renaming is safe. Classic
          // components look different, so those are only reported.
          fix: r.status === 'deprecated' && !r.looksDifferent ? f => f.replaceTextRange(range, r.replacement) : null,
        });
      }
    }

    /** Every string an expression can evaluate to, conditions left out. */
    function strings(node, inHelper) {
      if (!node) return;
      switch (node.type) {
        case 'Literal':
        case 'VLiteral':
          if (typeof node.value === 'string') check(node, node.range[0] + 1, node.range[1] - 1);
          break;
        case 'TemplateLiteral':
          node.quasis.forEach((q, i) => {
            // Parsers disagree on whether a quasi's range includes its
            // delimiters, so find the text from the raw value.
            const start = source.text.indexOf(q.value.raw, q.range[0]);
            const raw = q.value.raw;
            check(q, start, start + raw.length, i > 0 && /^\S/.test(raw), i < node.quasis.length - 1 && /\S$/.test(raw));
          });
          node.expressions.forEach(e => strings(e, inHelper));
          break;
        case 'ConditionalExpression': strings(node.consequent, inHelper); strings(node.alternate, inHelper); break;
        case 'LogicalExpression': if (node.operator !== '&&') strings(node.left, inHelper); strings(node.right, inHelper); break;
        case 'ArrayExpression': node.elements.forEach(e => strings(e, inHelper)); break;
        case 'ObjectExpression':
          node.properties.forEach(p => {
            if (p.type !== 'Property') return;
            // clsx({ 'padding-24': on }) and Vue's :class="{ … }" name classes in keys.
            if (!p.computed && p.key.type === 'Literal') strings(p.key, inHelper);
            if (inHelper === 'variants') strings(p.value, inHelper);
          });
          break;
        case 'CallExpression': call(node); break;
        case 'JSXExpressionContainer':
        case 'TSAsExpression':
        case 'ChainExpression': strings(node.expression, inHelper); break;
        default:
      }
    }
    function call(node) {
      const name = node.callee.type === 'Identifier' ? node.callee.name : null;
      if (!HELPERS.has(name)) return;
      const variants = name === 'cva' || name === 'tv';
      node.arguments.forEach(a => {
        if (variants && a.type === 'ObjectExpression') variantConfig(a);
        else strings(a, true);
      });
    }
    /** cva/tv config: only base, variants, slots and compound classes hold class names. */
    function variantConfig(obj) {
      for (const p of obj.properties) {
        if (p.type !== 'Property') continue;
        const key = p.key.name || p.key.value;
        if (key === 'base' || key === 'class' || key === 'className') strings(p.value, 'variants');
        else if (key === 'variants' || key === 'slots') leaves(p.value);
        else if (key === 'compoundVariants' && p.value.type === 'ArrayExpression') p.value.elements.forEach(e => e && e.type === 'ObjectExpression' && variantConfig(e));
      }
    }
    function leaves(node) {
      if (node.type === 'ObjectExpression') node.properties.forEach(p => p.type === 'Property' && leaves(p.value));
      else strings(node, 'variants');
    }

    const script = {
      JSXAttribute(node) {
        const name = node.name.name;
        if (name === 'className' || name === 'class') strings(node.value);
      },
      CallExpression: call,
    };
    const services = source.parserServices || context.parserServices;
    if (services && services.defineTemplateBodyVisitor) {
      return services.defineTemplateBodyVisitor({
        'VAttribute[directive=false][key.name="class"]'(node) { strings(node.value); },
        'VAttribute[directive=true][key.name.name="bind"][key.argument.name="class"]'(node) { if (node.value) strings(node.value.expression); },
      }, script);
    }
    return script;
  },
};

const plugin = { meta: { name: 'santycss', version: require('../../package.json').version }, rules: { 'valid-class': rule }, configs: {} };
plugin.configs.recommended = {
  name: 'santycss/recommended',
  plugins: { santycss: plugin },
  rules: { 'santycss/valid-class': 'error' },
};

module.exports = plugin;
