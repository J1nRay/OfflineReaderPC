import { defineStore } from 'pinia';
import { LINE_SPLIT_RULE, Pattern, TxtParserType, type TxtParseRule } from '../core/book/txt-parser';
import { cloneByJSON, errorHandler, newError, replaceInvisibleStr } from '../core/utils';
import type { TxtParseRuleEntity } from '../core/database/database';

/** 内置 TXT 解析规则 */
const DEFAULT_RULES: TxtParseRule[] = [
  {
    id: 'builtin-chapter',
    name: '内置',
    type: TxtParserType.CHAPTER_LIST,
    value: '^[　 \\t]*(?:序章|楔子|正文(?!完|结)|终章|后记|尾声|番外|第\\s{0,4}[\\d〇零一二两三四五六七八九十百千万壹贰叁肆伍陆柒捌玖拾佰仟]+?\\s{0,4}(?:章|节(?!课)|卷|集(?![合和]))).{0,30}$',
    flags: [Pattern.IGNORE_CASE, Pattern.MULTI_LINE, Pattern.GLOBAL],
    example: '第一章 标题',
    builtIn: true
  },
  LINE_SPLIT_RULE,
  {
    id: 'builtin-chapter-equal',
    name: '内置',
    type: TxtParserType.CHAPTER_LIST,
    value: '(?<=\\={3,6}).{1,40}?(?=\\=)',
    flags: [Pattern.IGNORE_CASE, Pattern.MULTI_LINE, Pattern.GLOBAL],
    example: '===第一章 标题===',
    builtIn: true
  },
  {
    id: 'num-chapter-list-rule',
    name: '数字编号章节',
    type: TxtParserType.CHAPTER_LIST,
    value: '^[　 \\t]*\\d{1,4}[.、．]\\s*.{0,40}$',
    flags: [Pattern.IGNORE_CASE, Pattern.MULTI_LINE, Pattern.GLOBAL],
    example: '1. 第一章标题',
    builtIn: true
  },
  {
    id: 'builtin-bookname-1',
    name: '内置',
    type: TxtParserType.BOOK_NAME,
    flags: [Pattern.IGNORE_CASE, Pattern.MULTI_LINE, Pattern.GLOBAL],
    value: '《(.+)》',
    example: '《书名》',
    builtIn: true
  },
  {
    id: 'builtin-bookname-2',
    name: '内置',
    type: TxtParserType.BOOK_NAME,
    flags: [],
    value: '书名：(.{1,})',
    example: '书名：XXX',
    builtIn: true
  },
  {
    id: 'builtin-bookname-3',
    name: '内置',
    type: TxtParserType.BOOK_NAME,
    flags: [],
    value: '(.+)\\r?\\n作者：.+',
    example: '书名\\r\\n作者：XXX',
    builtIn: true
  },
  {
    id: 'builtin-author',
    name: '内置',
    type: TxtParserType.AUTHOR,
    flags: [],
    value: '作者：(.{1,})',
    example: '作者：XXX',
    builtIn: true
  }
];

const orderKey = 'txt-rule-order';
function readOrder(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(orderKey) || '[]');
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
  } catch { return []; }
}

export const useTxtParseRuleStore = defineStore('TxtParseRule', {
  state: () => ({
    _rules: [] as TxtParseRule[],
    order: readOrder()
  }),
  getters: {
    rules(): TxtParseRule[] {
      const ranks = new Map(this.order.map((id, i) => [id, i]));
      const rank = (rule: TxtParseRule) => ranks.get(rule.id) ?? Infinity;
      return [...DEFAULT_RULES, ...this._rules].sort((a,b) => rank(a) - rank(b));
    }
  },
  actions: {
    move(rule: TxtParseRule, offset: number) {
      const list = this.rules.filter(r => r.type === rule.type);
      const i = list.findIndex(r => r.id === rule.id);
      if (i < 0 || !list[i + offset]) return;
      list.splice(i + offset, 0, ...list.splice(i, 1));
      const ids = [...list, ...this.rules.filter(r => r.type !== rule.type)].map(r => r.id);
      localStorage.setItem(orderKey, JSON.stringify(ids));
      this.order = ids;
    },
    async remove(id: string): Promise<void> {
      try {
        const i = this._rules.findIndex(v => v.id === id);
        if (i >= 0) {
          await GLOBAL_DB.store.txtParseRuleStore.remove(id);
          this._rules.splice(i, 1);
        }
      } catch (e) {
        return errorHandler(e);
      }
    },
    async put(entity: TxtParseRuleEntity) {
      const _entity = cloneByJSON(replaceInvisibleStr(entity));
      if (!_entity.id.trim()) throw newError('ID 为空');
      if (!_entity.name.trim()) throw newError('名称为空');
      if (!_entity.example.trim()) throw newError('示例为空');
      new RegExp(_entity.value);
      await GLOBAL_DB.store.txtParseRuleStore.put(_entity, false);
      const i = this._rules.findIndex(v => v.id === _entity.id);
      if (i >= 0) {
        this._rules[i] = _entity;
      } else {
        this._rules.push(_entity);
      }
    }
  }
});
