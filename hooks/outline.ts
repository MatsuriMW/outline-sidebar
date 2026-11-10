import type { Block, Evidence, Kind, Metrics, Resolution, Status, Tech, View } from '../types'
import { PH } from './icons'
import type { PhosphorIcon } from './icons'
import { STATUS_INFO, isForMe, isOpenStatus, statusText } from './status'

export { STATUSES, STATUS_GAP, STATUS_INFO, isForMe, isOpenStatus, nextBadStatus, nextStatus, normalizeStatus, statusText } from './status'

export const VIEW_INFO: Record<View, { label: string; aliases: string[] }> = {
  me: { label: '需要我做的', aliases: ['todo'] },
  conclusions: { label: '问题与结论', aliases: ['qa', 'questions', 'concl', 'conclusion'] },
  asks: { label: '我让它做的', aliases: ['ask'] },
  done: { label: '它已做的', aliases: ['did'] },
  all: { label: '全部', aliases: [] },
  tech: { label: '技术信息', aliases: ['stats'] },
}

export const DEFAULT_KEYS = 'me,conclusions,asks,done,all,tech'

/** 把配置里的 `me,conclusions,asks,…` 读成数字键的顺序；写错的跳过，漏掉的视图补在后面 */
export const parseKeys = (text: string): View[] => {
  const known = Object.keys(VIEW_INFO) as View[]
  const picked: View[] = []
  for (const word of text.split(/[,，\s]+/)) {
    const v = viewFromArg(word)
    if (v !== undefined && !picked.includes(v)) picked.push(v)
  }
  for (const v of known) if (!picked.includes(v)) picked.push(v)
  return picked.slice(0, 9)
}

export const viewFromArg = (word: string): View | undefined => {
  const w = word.trim().toLowerCase()
  for (const [v, info] of Object.entries(VIEW_INFO) as [View, { aliases: string[] }][]) {
    if (v === w || info.aliases.includes(w)) return v
  }
  return undefined
}

/**
 * 人一次盯得住的块大约 5 个：视图栏、同一层的块、一块下面的「做了」，摆出来的都不超过这么多。
 * 多了就把一部分折进一行「…」，它自己也算一个；想看全的，展开那一行，或者层级切到「全部展开」
 */
export const MAX_SHOWN = 5

/** 子块类型：用文字标 */
export const KIND_BADGE: Record<Kind, { text: string; color: string } | undefined> = {
  turn: undefined,
  agent: { text: '子任务', color: 'merged' },
  fork: { text: 'fork', color: 'merged' },
  btw: { text: 'btw', color: 'ide' },
  recap: { text: '回顾', color: 'remember' },
  // 归组建的母块就是一个普通块，不打记号
  group: undefined,
}

// ---------- 字段图标（Phosphor；「需要我做」用 ASCII 的 -，证据用 ↳） ----------

export type Field =
  | 'needsMe' | 'did' | 'proof' | 'files' | 'conclusion' | 'question' | 'resolved' | 'ask'
  | 'coverage' | 'verified' | 'stale' | 'review' | 'reopen' | 'fix'
  | 'stats' | 'tokens' | 'cache' | 'time' | 'model' | 'skills' | 'mcp' | 'slash' | 'agents' | 'outline' | 'live' | 'last' | 'note'

export const FIELD: Record<Field, { icon: PhosphorIcon | Mark; label: string }> = {
  needsMe: { icon: 'point', label: '需要我做' },
  did: { icon: 'did', label: '做了' },
  proof: { icon: 'proof', label: '证据' },
  files: { icon: 'files', label: '改了的文件' },
  conclusion: { icon: 'conclusion', label: '结论' },
  question: { icon: 'question', label: '还没解决的问题' },
  resolved: { icon: 'resolved', label: '在第几轮解决' },
  ask: { icon: 'ask', label: '我的原话' },
  coverage: { icon: 'proof', label: '动作有记录：「做了」里的动作有工具记录的比例' },
  verified: { icon: 'resolved', label: '结果有验证：「做了」里的结果有跑成功的命令验证的比例' },
  stale: { icon: 'past', label: '待复验：验证过、后来又改了相关文件的结果' },
  review: { icon: 'resolved', label: '验收拦下率：验收时没让通过的比例' },
  reopen: { icon: 'past', label: '返工率：标了 Done 又被重新打开的比例' },
  fix: { icon: 'pending', label: '手动纠正过层级的块' },
  stats: { icon: 'stats', label: '技术信息' },
  tokens: { icon: 'tokens', label: 'token（↑ 输入 ↓ 输出）' },
  cache: { icon: 'cache', label: '缓存命中率' },
  time: { icon: 'time', label: '耗时' },
  model: { icon: 'model', label: '模型' },
  skills: { icon: 'skills', label: '技能' },
  mcp: { icon: 'mcp', label: 'MCP' },
  slash: { icon: 'slash', label: '斜杠命令' },
  agents: { icon: 'agents', label: '子代理' },
  outline: { icon: 'outline', label: '大纲自己的开销' },
  live: { icon: 'live', label: '进行中' },
  last: { icon: 'last', label: '刚才那一步' },
  note: { icon: 'note', label: '进度小结' },
}

/** 终端里画图标用的字：Phosphor 字体里的字，「需要我做」是 - */
/** 后来的对话自动了结的条目和块，标题前面带上它；我一改状态就没了 */
export const AUTO_TAG = '自动'

/** 没总结出标题、也没有原话可用的块 */
export const UNTITLED = '（没有标题）'

/** 「需要我做」那一条行首的记号 */
export const ITEM_MARK = '-'

/** 不用图标字体、直接画字的记号 */
const MARKS = { point: ITEM_MARK, proof: '↳' } as const
type Mark = keyof typeof MARKS
export const isMark = (icon: PhosphorIcon | Mark): icon is Mark => icon in MARKS

export const glyph = (field: Field) => {
  const icon = FIELD[field].icon
  return isMark(icon) ? MARKS[icon] : PH[icon]
}

/** 终端里的显示宽度：中日韩文字、全角符号和 emoji 占两格；图标字体（补充私用区）占一格 */
export const cellWidth = (text: string) => {
  let n = 0
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0
    if (cp === 0xfe0f || cp === 0x200d) continue
    if (cp >= 0xf0000) {
      n += 1
      continue
    }
    const isWide =
      (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3) || (cp >= 0xf900 && cp <= 0xfaff) ||
      (cp >= 0xfe30 && cp <= 0xfe4f) || (cp >= 0xff00 && cp <= 0xff60) || (cp >= 0xffe0 && cp <= 0xffe6) || cp >= 0x1f300
    n += isWide ? 2 : 1
  }
  return n
}

// ---------- 树 ----------

export const childrenOf = (list: readonly Block[], id: string | null) => list.filter(b => b.parent === id)

export const ancestorsOf = (list: readonly Block[], b: Block) => {
  const byId = new Map(list.map(one => [one.id, one]))
  const chain: Block[] = []
  let at = b.parent === null ? undefined : byId.get(b.parent)
  while (at !== undefined && chain.length < 64) {
    chain.unshift(at)
    at = at.parent === null ? undefined : byId.get(at.parent)
  }
  return chain
}

/** AI 挂层级最多挂到第几层（顶层是第 0 层）：同一话题接着聊的几轮是并列的，不该一轮套一轮往下长 */
export const MAX_DEPTH = 2

/** AI 选的母块太深就往上找祖先，让新块最多落在第 MAX_DEPTH 层；母块不在大纲里就放顶层 */
export const clampParent = (list: readonly Block[], parent: string | null): string | null => {
  const b = parent === null ? undefined : list.find(one => one.id === parent)
  if (b === undefined) return null
  const chain = [...ancestorsOf(list, b), b]
  return chain[Math.min(chain.length, MAX_DEPTH) - 1]!.id
}

/**
 * 一键重新排版：按模型给的「块 id → 母块 id」重挂 AI 排的那些轮。母块只认更早的一轮（不会成环，也不会把前面的挂到后面），
 * 太深的照 clampParent 往上挪；手动改过层级的块、子任务这类分支不动，模型漏掉的块留在原来的母块下面
 */
export const relayout = (list: readonly Block[], parents: Readonly<Record<string, unknown>>): Block[] => {
  const out = [...list]
  out.forEach((b, i) => {
    if (b.kind !== 'turn' || b.isManual) return
    const want = parents[b.id] === undefined ? b.parent : parents[b.id]
    const at = typeof want === 'string' ? out.findIndex(one => one.id === want) : -1
    out[i] = { ...b, parent: at >= 0 && at < i && out[at]!.kind === 'turn' ? clampParent(out, out[at]!.id) : null }
  })
  return out
}

/**
 * ⌘G 归组：选中的块挂到一个新的母块下面。新块落在第一个选中块的母块下、排在选中块里最早的那块的位置；
 * 选中的块连同子孙一起挪（祖先也选中了的只挪祖先）。「需要我做」的条目、「…」不算。
 * 层级不设上限，挪过的块都算手动改过层级，重新排版不再动。keys 按大纲里从上到下的顺序给；一块都没有就是 undefined
 */
export const groupBlocks = (list: readonly Block[], keys: readonly string[], id: string): Block[] | undefined => {
  const picked = new Set(keys.filter(k => moreRunId(k) === undefined && parseKey(k).index === undefined))
  const tops = keys.flatMap(k => list.filter(b => b.id === k && picked.has(b.id) && !ancestorsOf(list, b).some(a => picked.has(a.id))))
  const first = tops[0]
  if (first === undefined) return undefined
  const ids = new Set(tops.map(b => b.id))
  const at = Math.min(...tops.map(b => list.indexOf(b)))
  const isSettled = tops.every(b => isSettledTree(list, b))
  const group: Block = {
    id, kind: 'group', turn: Math.max(...tops.map(b => b.turn)), ask: '', title: `${first.title || UNTITLED} 等 ${tops.length} 块`,
    status: isSettled ? 'DONE' : 'TODO', did: [], conclusion: '', questions: [], needsMe: [],
    parent: first.parent, isManual: true, isStatusManual: false, isPending: false, files: [], commands: 0,
  }
  const moved = list.map(b => (ids.has(b.id) ? { ...b, parent: id, isManual: true } : b))
  return [...moved.slice(0, at), group, ...moved.slice(at)]
}

/** 解散组：组下面的块提到组所在的那一层，组本身删掉。只认归组建的块，别的块是一轮对话，不能删 */
export const ungroupBlock = (list: readonly Block[], id: string): Block[] | undefined => {
  const group = list.find(b => b.id === id)
  if (group?.kind !== 'group') return undefined
  return list.filter(b => b.id !== id).map(b => (b.parent === id ? { ...b, parent: group.parent, isManual: true } : b))
}

/**
 * 后来的对话了结了这一块里等我的事，按条改：我自己说的（user）直接 Done；Claude 说替我办了的（claude）改成 ToReview 等我看。
 * 都打上「自动」的记号；我手动改过的条目和块不动。条目全了结、而且都是我说的，块也跟着 Done
 */
export const applyResolutions = (b: Block, found: readonly Resolution[], turn: number | undefined, now: number): Block => {
  const mine = found.filter(r => parseKey(r.key).blockId === b.id)
  if (mine.length === 0) return b
  const settle = (by: Resolution['by']): Status => (by === 'user' ? 'DONE' : 'TOREVIEW')
  if (b.needsMe.length === 0) {
    const by = mine[0]!.by
    return b.isStatusManual || !isForMe(b.status) || b.status === 'TOREVIEW' ? b : { ...b, status: settle(by), autoResolved: by, resolvedIn: turn, statusAt: now }
  }
  const marks = b.needsMe.map((_, i) => b.needsMeStatus?.[i] ?? null)
  const auto = b.needsMe.map((_, i) => b.needsMeAuto?.[i] ?? null)
  let isChanged = false
  for (const r of mine) {
    const { index } = parseKey(r.key)
    // 只给了块 id：块里每一条还没了结的都算
    const which = index === undefined ? b.needsMe.map((_, i) => i) : [index]
    for (const i of which) {
      if (i >= b.needsMe.length || !isOpenStatus(itemStatus(b, i))) continue
      // 我手动改过的不动；之前自动改的可以再改
      if (marks[i] !== null && auto[i] === null) continue
      marks[i] = settle(r.by)
      auto[i] = r.by
      isChanged = true
    }
  }
  if (!isChanged) return b
  const updated: Block = { ...b, needsMeStatus: marks, needsMeAuto: auto }
  const isAllSettled = b.needsMe.every((_, i) => !isOpenStatus(itemStatus(updated, i)))
  return isAllSettled && !b.isStatusManual && isForMe(b.status) && b.status !== 'TOREVIEW' ? { ...updated, status: 'DONE', resolvedIn: turn, statusAt: now } : updated
}

/** 「需要我做」第 i 条的状态：单独改过就用改过的，没改过就跟着块走 */
export const itemStatus = (b: Block, i: number): Status => b.needsMeStatus?.[i] ?? (isOpenStatus(b.status) ? 'TODO' : 'DONE')

/** 这一块还有没办完的、要我做的事 */
export const hasOpenForMe = (b: Block) => b.needsMe.some((_, i) => isOpenStatus(itemStatus(b, i))) || (b.needsMe.length === 0 && isForMe(b.status))

export const matches = (b: Block, v: View) => {
  if (b.live !== undefined) return true
  if (v === 'me') return b.needsMe.length > 0 || isForMe(b.status)
  if (v === 'asks') return b.kind === 'turn' || b.kind === 'btw'
  if (v === 'done') return b.did.length > 0 || b.files.length > 0 || (b.kind !== 'turn' && b.kind !== 'recap' && b.conclusion !== '')
  if (v === 'conclusions') return b.conclusion !== '' || questionOf(b) !== ''
  if (v === 'tech') return b.tech !== undefined
  return true
}

/**
 * 我这一轮问的问题（问句），这一轮不是在提问就是空串。总结时模型写的；
 * 加这个字段之前总结的块没有，原话以问号结尾的拿原话顶上；/btw 本来就是问题
 */
export const questionOf = (b: Block) => {
  if (b.myQuestion !== undefined) return b.myQuestion
  const said = b.ask.replace(/\s+/g, ' ').trim()
  return b.kind === 'btw' || /[?？]$/.test(said) ? clip(said, 60) : ''
}

/** 块在某个视图里的标题：「问题与结论」里，我问过问题的块拿问句当标题，下面跟着结论 */
export const titleIn = (b: Block, v: View) => {
  const q = v === 'conclusions' ? questionOf(b) : ''
  return q !== '' ? q : b.title
}

/** 搜索：标题、原话、做了、结论、问题、「需要我做」里有没有这个词（不分大小写） */
export const searchHit = (b: Block, query: string) => {
  const q = query.trim().toLowerCase()
  if (q === '') return true
  return [b.title, b.ask, b.myQuestion ?? '', b.conclusion, ...b.did, ...b.questions, ...b.needsMe].some(text => text.toLowerCase().includes(q))
}

/** 隔了这么多轮还开着、状态没人动过，算「长期没动」 */
export const STALE_TURNS = 10

/** 长期没动的块攒到这么多，才提示一键 Done */
export const STALE_MIN = 5

/**
 * 长期没动的块：还开着、离最新一轮隔了 STALE_TURNS 轮以上、我也没手动改过状态。
 * 待验收的不算：ToReview 要我看过证据才能 Done，不能一键带过
 */
export const staleBlocks = (list: readonly Block[]) => {
  const latest = list.reduce((n, b) => Math.max(n, b.turn), 0)
  return list.filter(b => isOpenStatus(b.status) && b.status !== 'TOREVIEW' && !b.isStatusManual && b.live === undefined && !b.isPending && latest - b.turn >= STALE_TURNS)
}

/**
 * G 跳到哪条消息：块跳到我那条消息（从我问的什么读起）；「需要我做」的一条跳到这一轮最后那条回答，那是它的出处。
 * 子任务、btw 这些没有自己的消息，跳到它所在那一轮
 */
export const jumpTarget = (list: readonly Block[], key: string) => {
  const { blockId, index } = parseKey(key)
  const b = list.find(one => one.id === blockId)
  const turn = b?.kind === 'turn' ? b : list.find(one => one.id === b?.parent)
  if (turn === undefined) return undefined
  const answer = index !== undefined ? turn.answerId : undefined
  return answer ?? turn.messageId
}

/** 还没办完的「需要我做的」条数，面板上的角标 */
export const waitingCount = (list: readonly Block[]) =>
  list.reduce((n, b) => {
    if (b.live !== undefined) return n
    const open = b.needsMe.filter((_, i) => isOpenStatus(itemStatus(b, i))).length
    return n + (b.needsMe.length > 0 ? open : isForMe(b.status) ? 1 : 0)
  }, 0)

/** 「需要我做」的一条，在大纲里是块下面一行，能单独选中、改状态 */
export type Item = { index: number; text: string; status: Status }

export type Row = {
  block: Block
  item?: Item
  /** 光标认的 id：块就是块的 id，条目是「块 id#第几条」 */
  key: string
  depth: number
  isContext: boolean
  hasChildren: boolean
  isFolded: boolean
  /** 标题行前的引导线：「│  ├─ 」 */
  prefix: string
  /** 标题下面字段行前的引导线，竖线一直连到子块和下一个兄弟块 */
  cont: string
  /** 顶层话题（第一个除外）前空一行，让一个话题和它的子块聚成一团 */
  isGap: boolean
  /** 这一行是折起来的「…」：折进去的块 id（和「需要我做」条目的 id）；block 是第一个折进去的块 */
  more?: string[]
  /** 同一层超过 MAX_SHOWN 个折起来的「…」：这一行的字。没有就是一串整棵都了结的顶层块 */
  moreText?: string
}

export const itemKey = (blockId: string, index: number) => `${blockId}#${index}`

/** 「…」那一行的 id：这一串第一块的 id 前面加 more:，不会和块、条目的 id 撞上 */
export const moreKey = (blockId: string) => `more:${blockId}`
/** 「…」那一行的字：一串整棵都了结的顶层块，或者同一层太多、折起来的几个 */
export const moreLabel = (row: Row) => row.moreText ?? `已了结 ${row.more?.length ?? 0} 块`
/** 「…」那一行在终端里的标题 */
export const moreTitle = (row: Row) => `${moreLabel(row)}（→ 展开）`
/** 是「…」那一行的话，给出这一串第一块的 id */
export const moreRunId = (key: string | null) => (key?.startsWith('more:') === true ? key.slice('more:'.length) : undefined)

export const parseKey = (key: string) => {
  const at = key.lastIndexOf('#')
  return at < 0 ? { blockId: key } : { blockId: key.slice(0, at), index: Number(key.slice(at + 1)) }
}

/** 已了结的状态：做完的、不做了的、我已经答过是或否的、我跳过的。层级「去掉 Done」藏起来，整棵都是这些的子树自动折叠 */
const SETTLED: readonly Status[] = ['DONE', 'CANCELLED', 'YES', 'NO', 'SKIP']

/** 这一块连同它的「需要我做」条目、所有子孙都了结了 */
const isSettledTree = (list: readonly Block[], b: Block): boolean =>
  SETTLED.includes(b.status) &&
  b.live === undefined &&
  !b.isPending &&
  b.needsMe.every((_, i) => SETTLED.includes(itemStatus(b, i))) &&
  childrenOf(list, b.id).every(kid => isSettledTree(list, kid))

/** 自动折叠只在看当前进度的视图里生效 */
const AUTO_FOLD_VIEWS: readonly View[] = ['me', 'asks', 'all']

/**
 * 自动折叠：整棵都了结的块折起来，除了我手动打开过的（unfolded）和先别折的（hold：光标所在的块、它的祖先、光标刚离开还在缓冲的）。
 * 这样的顶层块连着 MORE_MIN 块以上，整串再折成一行「…」；我展开过的「…」里的块（shownRuns）不再折进去。
 * isDoneFolded（F 一键收起已完成）：整棵了结的顶层块不管连着几块、是不是最新那块、光标在不在上面，都折进「…」
 */
export type AutoFold = { unfolded: readonly string[]; hold: readonly string[]; shownRuns: readonly string[]; isDoneFolded?: boolean; isDetailed?: boolean }

/** 连着几块整棵都了结的顶层块，才折成「…」 */
const MORE_MIN = 3

/**
 * 按视图把树摊成可见的行。除「全部」外都是 sparse tree：命中的块和它们的祖先，其余不显示。
 * hideDone（层级「去掉 Done」）：已了结的块和「需要我做」条目也不算命中，块下面还有没了结的子块时留着当上下文。
 * query（搜索）：还得含这个词才算命中，「全部」视图也一样摊成 sparse tree。
 * 同一层超过 MAX_SHOWN 个，前面的折进一行「…」（见 capNodes）；搜索时、层级「全部展开」（isDetailed）时不折
 */
export const visibleRows = (list: readonly Block[], v: View, folded: readonly string[], zoom: string | null, open: readonly string[] = [], hideDone = false, auto?: AutoFold, query = ''): Row[] => {
  // 「问题与结论」「它已做的」「技术信息」本来就是看做完的事，不自动折
  const isAutoFolded = (b: Block) =>
    auto !== undefined && AUTO_FOLD_VIEWS.includes(v) && !auto.unfolded.includes(b.id) && !auto.hold.includes(b.id) && isSettledTree(list, b)
  const isFiltered = v !== 'all' || hideDone || query.trim() !== ''
  const hit = (b: Block) => matches(b, v) && !(hideDone && SETTLED.includes(b.status)) && searchHit(b, query)
  const keep = new Set<string>()
  if (isFiltered) {
    for (const b of list) {
      if (!hit(b)) continue
      keep.add(b.id)
      for (const a of ancestorsOf(list, b)) keep.add(a.id)
    }
  }
  const rows: Row[] = []
  const shown = (bs: Block[]) => (isFiltered ? bs.filter(b => keep.has(b.id)) : bs)
  /** more：折起来的「…」，里面是折进去的 id；moreText 没有就是一串整棵了结的顶层块 */
  type Node = { block: Block; item?: Item; more?: string[]; moreText?: string }
  const nodeKey = (n: Node) => (n.more !== undefined ? moreKey(n.more[0]!) : n.item !== undefined ? itemKey(n.block.id, n.item.index) : n.block.id)
  const isCapped = auto !== undefined && auto.isDetailed !== true && query.trim() === ''
  /**
   * 同一层超过 MAX_SHOWN 个：留最新的几个，前面的折进一行「…」，连它一共 MAX_SHOWN 个。
   * 光标在上面的、正在跑的照留（留的多了就超一点）；这一层展开过的不折；只折得出一个的不折，不省地方
   */
  const capNodes = (nodes: Node[]): Node[] => {
    if (!isCapped || auto === undefined || nodes.length <= MAX_SHOWN) return nodes
    // 这一层的「…」展开过，就整层摆出来
    if (nodes.some(n => auto.shownRuns.includes(nodeKey(n)))) return nodes
    const isKept = (n: Node) => auto.hold.includes(nodeKey(n)) || (n.more === undefined && n.item === undefined && n.block.live !== undefined)
    let room = MAX_SHOWN - 1 - nodes.filter(isKept).length
    const kept = new Set<Node>()
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i]!
      if (isKept(n)) kept.add(n)
      else if (room > 0) {
        kept.add(n)
        room--
      }
    }
    const hidden = nodes.filter(n => !kept.has(n))
    if (hidden.length < 2) return nodes
    const ids = hidden.flatMap(n => n.more ?? [nodeKey(n)])
    // 折进去的里面还有等我的，在「…」上说一声，别让它们被忘了
    const waiting = hidden.filter(n => (n.more !== undefined ? false : n.item !== undefined ? isOpenStatus(n.item.status) : hasOpenForMe(n.block))).length
    return [{ block: hidden[0]!.block, more: ids, moreText: `还有 ${ids.length} 项${waiting > 0 ? `，${waiting} 件等你` : ''}` }, ...nodes.filter(n => kept.has(n))]
  }
  const walk = (node: Node, depth: number, parentCont: string, isLast: boolean) => {
    const b = node.block
    const own = depth === 0 ? '' : isLast ? '   ' : '│  '
    const branch = depth === 0 ? '' : isLast ? '└─ ' : '├─ '
    const below = parentCont + own
    if (node.more !== undefined) {
      rows.push({ block: b, key: nodeKey(node), depth, isContext: false, hasChildren: false, isFolded: true, prefix: parentCont + branch, cont: below + '  ', isGap: depth === 0 && rows.length > 0, more: node.more, ...(node.moreText === undefined ? {} : { moreText: node.moreText }) })
      return
    }
    if (node.item !== undefined) {
      rows.push({ block: b, item: node.item, key: itemKey(b.id, node.item.index), depth, isContext: false, hasChildren: false, isFolded: false, prefix: parentCont + branch, cont: below + '  ', isGap: false })
      return
    }
    // 「需要我做」的条目排在子块前面，各占一行
    const showItems = (v === 'me' || open.includes(b.id)) && !(isFiltered && !hit(b))
    const items: Node[] = showItems
      ? b.needsMe.map((text, index) => ({ block: b, item: { index, text, status: itemStatus(b, index) } })).filter(one => !(hideDone && SETTLED.includes(one.item.status)))
      : []
    const kids: Node[] = capNodes([...items, ...shown(childrenOf(list, b.id)).map(block => ({ block }))])
    const isFolded = kids.length > 0 && (folded.includes(b.id) || isAutoFolded(b))
    rows.push({
      block: b,
      key: b.id,
      depth,
      isContext: isFiltered && !hit(b),
      hasChildren: kids.length > 0,
      isFolded,
      prefix: parentCont + branch,
      cont: below + (kids.length > 0 && !isFolded ? '│ ' : '  '),
      isGap: depth === 0 && rows.length > 0,
    })
    if (!isFolded) kids.forEach((kid, i) => walk(kid, depth + 1, below, i === kids.length - 1))
  }
  const top = shown(zoom === null ? childrenOf(list, null) : list.filter(b => b.id === zoom))
  // 大纲上半截一长串整棵都了结的顶层块折成一行「…」；最新那块总留着，搜索和聚焦时不折。一键收起已完成时只看整棵了结没有
  const canMore = auto !== undefined && zoom === null && query.trim() === ''
  const isDoneFolded = auto?.isDoneFolded === true
  const inRun = (b: Block, i: number) =>
    !auto!.shownRuns.includes(b.id) && (isDoneFolded ? AUTO_FOLD_VIEWS.includes(v) && isSettledTree(list, b) : i < top.length - 1 && isAutoFolded(b))
  const entries: Node[] = []
  let i = 0
  while (i < top.length) {
    let end = i
    while (canMore && end < top.length && inRun(top[end]!, end)) end++
    if (end - i >= (isDoneFolded ? 1 : MORE_MIN)) {
      entries.push({ block: top[i]!, more: top.slice(i, end).map(b => b.id) })
      i = end
    } else {
      entries.push({ block: top[i]! })
      i++
    }
  }
  // 顶层也一样：一串了结的「…」算一个，太多了再折
  capNodes(entries).forEach((node, n, all) => walk(node, 0, '', n === all.length - 1))
  return rows
}

// ---------- 每块下面显示的行 ----------

/** 一行里的一段：一个图标加一段字。一行可以有好几段（🗄️ 3.2k  🎯 90%  🕐 12s） */
export type Part = { field: Field; text: string }

/** level 1 缩进一层；bullet 是某个字段下的一条，画 • 不画图标 */
export type Line = { parts: Part[]; color?: string; level?: 1; bullet?: true }

const one = (field: Field, text: string, extra: Partial<Line> = {}): Line => ({ parts: [{ field, text }], ...extra })

/** 一个字段的几条：一条就跟图标同一行，多条就图标单独一行、条目缩进 */
const group = (field: Field, items: readonly string[]): Line[] =>
  items.length <= 1 ? items.map(text => one(field, text)) : [one(field, ''), ...items.map(text => one(field, text, { level: 1, bullet: true }))]

/** 「做了」第 i 条是不是结果（某件事现在成立），不是动作 */
export const isResult = (b: Block, i: number) => b.didResult?.[i] === true

const proofsOf = (b: Block, i: number) => (b.didEvidence?.[i] ?? []).map(n => b.evidence?.[n]).filter((e): e is Evidence => e !== undefined)

/** 「做了」第 i 条站得住：动作挂上工具记录就算；结果要挂一条跑成功的命令，光改文件证明不了结果 */
export const isProven = (b: Block, i: number) => {
  const proofs = proofsOf(b, i)
  return isResult(b, i) ? proofs.some(e => e.kind === 'run' && e.isOk) : proofs.length > 0
}

/** 一条结果依赖的文件：同一轮里、验证它的最后一条命令之前改过的文件 */
const factFiles = (b: Block, i: number) => {
  const all = b.evidence ?? []
  const runs = (b.didEvidence?.[i] ?? []).filter(n => all[n]?.kind === 'run' && all[n]?.isOk === true)
  if (runs.length === 0) return []
  return all.slice(0, Math.max(...runs)).flatMap(e => (e.kind === 'edit' ? [e.text] : []))
}

/**
 * 待复验的结果（key 是「块 id#第几条」）：验证过，但后来哪一轮又改了它依赖的文件。只比对文件名，不经过模型。
 * 同一轮里没改文件就验证的（比如只查了线上页面），判断不了过没过期，不算
 */
export const staleFacts = (list: readonly Block[]): ReadonlySet<string> => {
  const out = new Set<string>()
  for (const b of list) {
    if (b.kind !== 'turn' || b.didResult === undefined) continue
    b.did.forEach((_, i) => {
      if (!isResult(b, i) || !isProven(b, i)) return
      const files = factFiles(b, i)
      if (list.some(later => later.kind === 'turn' && later.turn > b.turn && later.files.some(f => files.includes(f)))) out.add(itemKey(b.id, i))
    })
  }
  return out
}

const NO_STALE: ReadonlySet<string> = new Set()

/** 一条证据：改了哪个文件；跑了哪条命令，✓ 成功 / ✗ 报错，→ 后面是输出的最后一行 */
const evidenceLine = (e: Evidence): Line => {
  const text = e.kind === 'edit' ? `${e.isOk ? '' : '✗ '}改 ${e.text}` : `${e.isOk ? '✓' : '✗'} ${e.text}${e.tail === undefined ? '' : ` → ${e.tail}`}`
  const color = !e.isOk ? STATUS_INFO.FAILED.color : e.kind === 'run' ? STATUS_INFO.DONE.color : undefined
  return one('proof', text, { level: 1, ...(color === undefined ? {} : { color }) })
}

/**
 * 每条「做了」下面挂它的证据。站不住的标出来，验收时一眼看得到：动作没有工具记录是「无证据」，
 * 结果没有跑成功的命令是「未验证」，验证过、后来又改了相关文件的是「待复验」
 */
const didLines = (b: Block, stale: ReadonlySet<string>, isOpen: boolean): Line[] => {
  // 超过 MAX_SHOWN 条只摆前几条，连「另有几条」一共 MAX_SHOWN 行；展开详情看全部
  const rest = isOpen || b.did.length <= MAX_SHOWN ? 0 : b.did.length - (MAX_SHOWN - 1)
  const more = rest === 0 ? [] : [one('did', `另有 ${rest} 条（展开详情看全部）`, { level: 1 })]
  // 加证据之前存下的块没有这一项，照旧画
  if (b.didEvidence === undefined) return [...group('did', b.did.slice(0, b.did.length - rest)), ...more]
  const isMany = b.did.length > 1
  const out: Line[] = isMany ? [one('did', '')] : []
  b.did.slice(0, b.did.length - rest).forEach((text, i) => {
    const proofs = proofsOf(b, i)
    const flag = !isProven(b, i) ? (isResult(b, i) ? '未验证' : '无证据') : stale.has(itemKey(b.id, i)) ? '待复验' : ''
    const extra: Partial<Line> = { ...(isMany ? { level: 1 as const, bullet: true as const } : {}), ...(flag === '' ? {} : { color: STATUS_INFO.TOREVIEW.color }) }
    out.push(one('did', flag === '' ? text : `${text}（${flag}）`, extra))
    out.push(...proofs.slice(0, 3).map(evidenceLine))
    if (proofs.length > 3) out.push(one('proof', `另有 ${proofs.length - 3} 条`, { level: 1 }))
  })
  return [...out, ...more]
}

/**
 * 「我让它做的」：每件事带上我的原话、做成了几件、证据够不够、还有几件等我，以及结论。
 * 被打断以后扫一遍这个视图，就能把「当时要干什么、做到哪了」重新装回脑子里
 */
const askLines = (b: Block, stale: ReadonlySet<string>): Line[] => {
  const lines: Line[] = []
  const said = b.ask.replace(/\s+/g, ' ').trim()
  if (said !== '' && said !== b.title) lines.push(one('ask', clip(said, 80)))
  const parts: Part[] = []
  if (b.did.length > 0) {
    const proven = b.did.filter((_, i) => isProven(b, i)).length
    const results = b.did.filter((_, i) => isResult(b, i)).length
    const verified = b.did.filter((_, i) => isResult(b, i) && isProven(b, i)).length
    const stales = b.did.filter((_, i) => stale.has(itemKey(b.id, i))).length
    const text = [
      `做了 ${b.did.length} 件`,
      ...(b.didEvidence === undefined ? [] : [`有证据 ${proven}`]),
      ...(results > 0 ? [`结果已验证 ${verified}/${results}`] : []),
      ...(stales > 0 ? [`待复验 ${stales}`] : []),
    ].join(' · ')
    parts.push({ field: 'did', text })
  }
  const waiting = b.needsMe.filter((_, i) => isOpenStatus(itemStatus(b, i))).length
  if (waiting > 0) parts.push({ field: 'needsMe', text: `等我 ${waiting} 件` })
  if (parts.length > 0) lines.push({ parts })
  if (b.conclusion !== '') lines.push(one('conclusion', b.conclusion))
  return lines
}

const elapsed = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`
}

const tokens = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}k` : String(n))

export const cacheHit = (t: Tech) => {
  const all = t.input + t.cacheRead + t.cacheWrite
  return all === 0 ? undefined : Math.round((t.cacheRead / all) * 100)
}

export const techLines = (t: Tech): Line[] => {
  const hit = cacheHit(t)
  const usage: Part[] = [{ field: 'tokens', text: `↑${tokens(t.input + t.cacheRead + t.cacheWrite)} ↓${tokens(t.output)}` }]
  if (hit !== undefined) usage.push({ field: 'cache', text: `${hit}%` })
  usage.push({ field: 'time', text: elapsed(t.durationMs) })
  if (t.model !== '') usage.push({ field: 'model', text: t.model.replace(/^claude-/, '') })
  const lines: Line[] = [{ parts: usage }]
  lines.push(...group('skills', t.skills))
  lines.push(...group('mcp', t.mcp))
  if ((t.slash ?? []).length > 0) lines.push(one('slash', (t.slash ?? []).map(c => `/${c}`).join(' ')))
  if (t.agents > 0) lines.push({ parts: [{ field: 'agents', text: `×${t.agents}` }, { field: 'tokens', text: tokens(t.agentTokens) }] })
  if (t.outlineTokens > 0) lines.push({ parts: [{ field: 'outline', text: '' }, { field: 'tokens', text: tokens(t.outlineTokens) }] })
  return lines
}

/** 进行中那一轮的实时进度，在任何视图里都显示 */
export const liveLines = (b: Block, now: number): Line[] => {
  const live = b.live
  if (live === undefined) return []
  // 步数不说明什么，不显示；跑了多久（卡没卡住）、改了几个文件才是要看的
  const parts: Part[] = [{ field: 'time', text: elapsed(now - live.startedAt) }]
  if (b.files.length > 0) parts.push({ field: 'files', text: `${b.files.length} 个文件` })
  if (live.isRefreshing === true) parts.push({ field: 'note', text: '…' })
  const lines: Line[] = [{ parts, color: 'claude' }]
  if (live.last !== '') lines.push(one('last', live.last))
  if (live.note !== undefined && live.note !== '') lines.push(one('note', live.note, { color: 'claude' }))
  return lines
}

/** 某块在某个视图下要显示的字段；`isOpen` 是我展开了详情，`stale` 是待复验的结果（staleFacts）。「需要我做」的条目不在这里，是单独的行 */
export const blockLines = (b: Block, v: View, isOpen: boolean, now = 0, stale: ReadonlySet<string> = NO_STALE): Line[] => {
  const lines: Line[] = b.live === undefined ? [] : liveLines(b, now)
  // 进行中的块：手动刷新出来的进展在任何视图里都直接露出来
  if (v === 'asks' && !isOpen && b.live === undefined) return [...lines, ...askLines(b, stale)]
  if (v === 'done' || isOpen || b.live !== undefined) lines.push(...didLines(b, stale, isOpen))
  if ((v === 'done' || isOpen) && b.files.length > 0) lines.push(one('files', b.files.join('、')))
  if ((v === 'conclusions' || v === 'done' || isOpen) && b.conclusion !== '') lines.push(one('conclusion', b.conclusion))
  if (v === 'tech' && b.tech !== undefined) lines.push(...techLines(b.tech))
  if (isOpen) {
    lines.push(...group('question', b.questions))
    if (b.resolvedIn !== undefined) lines.push(one('resolved', `#${b.resolvedIn}`))
    if (b.ask !== '' && b.ask !== b.title) lines.push(one('ask', b.ask.replace(/\s+/g, ' ')))
    // 展开详情时，技术信息收进一个小节，缩进一层
    if (v !== 'tech' && b.tech !== undefined) lines.push(one('stats', ''), ...techLines(b.tech).map(l => ({ ...l, level: 1 as const })))
  }
  return lines
}

/** 终端里一行的字：每段「图标 字」，段与段之间空两格 */
export const lineText = (line: Line) => line.parts.map(p => `${glyph(p.field)}${p.text === '' ? '' : ` ${p.text}`}`).join('  ')

// ---------- 导出 ----------

const partsText = (parts: readonly Part[]) => parts.map(p => (p.text === '' ? FIELD[p.field].label : `${FIELD[p.field].label} ${p.text}`)).join(' · ')

/** 把当前视图导出成 Markdown 大纲（不用图标字体，换个地方打开也看得懂） */
export const toMarkdown = (list: readonly Block[], rows: readonly Row[], v: View, open: readonly string[], date: string) => {
  const out = [`# 会话大纲：${VIEW_INFO[v].label}`, '', `导出于 ${date}，共 ${rows.filter(r => !r.isContext && r.item === undefined).length} 块`, '']
  const stale = staleFacts(list)
  for (const row of rows) {
    const b = row.block
    const pad = '  '.repeat(row.depth)
    if (row.item !== undefined) {
      out.push(`${pad}- ${STATUS_INFO[row.item.status].label} ${row.item.text}`)
      continue
    }
    const badge = KIND_BADGE[b.kind]
    out.push(`${pad}- ${STATUS_INFO[b.status].label} ${badge === undefined ? '' : `[${badge.text}] `}${titleIn(b, v)}${row.isContext ? '（上下文）' : ''}`)
    if (row.isContext) continue
    for (const line of blockLines(b, v, open.includes(b.id), 0, stale)) {
      const indent = line.level === 1 ? '    ' : '  '
      out.push(`${pad}${indent}- ${line.bullet === true ? (line.parts[0]?.text ?? '') : partsText(line.parts)}`)
    }
  }
  if (v === 'tech') {
    const total = sumTech(list)
    if (total !== undefined) out.push('', '## 本次会话合计', '', ...techLines(total).map(l => `- ${partsText(l.parts)}`))
  }
  return `${out.join('\n')}\n`
}

// ---------- 验收指标 ----------

export const NO_METRICS: Metrics = { did: 0, proven: 0, results: 0, verified: 0, stale: 0, reviewed: 0, blocked: 0, finished: 0, reopened: 0, fixed: 0 }

/** 从块上的标记数出验收指标：动作有记录、结果有验证、待复验、验收拦下率、返工率、纠正层级 */
export const measure = (list: readonly Block[]): Metrics => {
  const m = { ...NO_METRICS, stale: staleFacts(list).size }
  for (const b of list) {
    if (b.kind !== 'turn') continue
    if (b.didEvidence !== undefined) {
      b.did.forEach((_, i) => {
        if (isResult(b, i)) {
          m.results += 1
          if (isProven(b, i)) m.verified += 1
        } else {
          m.did += 1
          if (isProven(b, i)) m.proven += 1
        }
      })
    }
    if (b.reviewPassed === true || b.reviewBlocked === true) m.reviewed += 1
    if (b.reviewBlocked === true) m.blocked += 1
    if (b.status === 'DONE' || b.isReopened === true) m.finished += 1
    if (b.isReopened === true) m.reopened += 1
    if (b.isManual) m.fixed += 1
  }
  return m
}

export const addMetrics = (a: Metrics, b: Metrics): Metrics => ({
  did: a.did + b.did, proven: a.proven + b.proven, results: a.results + b.results, verified: a.verified + b.verified, stale: a.stale + b.stale,
  reviewed: a.reviewed + b.reviewed, blocked: a.blocked + b.blocked,
  finished: a.finished + b.finished, reopened: a.reopened + b.reopened, fixed: a.fixed + b.fixed,
})

const ratio = (word: string, n: number, total: number) => (total === 0 ? `${word} —` : `${word} ${n}/${total} · ${Math.round((n * 100) / total)}%`)

export const metricsLines = (saved: Metrics): Line[] => {
  // 旧版本算好存下的指标没有结果那几项
  const m = { ...NO_METRICS, ...saved }
  return [
    { parts: [{ field: 'coverage', text: ratio('动作有记录', m.proven, m.did) }, { field: 'verified', text: ratio('结果有验证', m.verified, m.results) }] },
    { parts: [{ field: 'review', text: ratio('拦下', m.blocked, m.reviewed) }, { field: 'reopen', text: ratio('重开', m.reopened, m.finished) }] },
    { parts: [{ field: 'stale', text: `待复验 ${m.stale} 条` }, { field: 'fix', text: `纠正层级 ${m.fixed} 块` }] },
  ]
}

export const sumTech = (list: readonly Block[]): Tech | undefined => {
  const all = list.map(b => b.tech).filter((t): t is Tech => t !== undefined)
  if (all.length === 0) return undefined
  const unique = (take: (t: Tech) => string[]) => [...new Set(all.flatMap(take))]
  return {
    durationMs: all.reduce((s, t) => s + t.durationMs, 0),
    model: '',
    input: all.reduce((s, t) => s + t.input, 0),
    output: all.reduce((s, t) => s + t.output, 0),
    cacheRead: all.reduce((s, t) => s + t.cacheRead, 0),
    cacheWrite: all.reduce((s, t) => s + t.cacheWrite, 0),
    slash: unique(t => t.slash ?? []),
    skills: unique(t => t.skills),
    mcp: unique(t => t.mcp),
    agents: all.reduce((s, t) => s + t.agents, 0),
    agentTokens: all.reduce((s, t) => s + t.agentTokens, 0),
    outlineTokens: all.reduce((s, t) => s + t.outlineTokens, 0),
  }
}

export const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text)

// ---------- 交给树视图（Client）画的数据 ----------

export type TreeLine = { text: string; color?: string; level?: 1; isBullet?: boolean }

export type TreeRow = {
  key: string
  prefix: string
  cont: string
  isGap: boolean
  arrow: string
  status: string
  statusColor: string
  /** 还在办的，状态和标题加粗 */
  isOpen: boolean
  /** Doing 的图标要转 */
  isSpinning: boolean
  badge?: { text: string; color: string }
  title: string
  isAt: boolean
  isContext: boolean
  /** 已了结的，标题变暗 */
  isClosed: boolean
  isCanceled: boolean
  /** 「需要我做」的一条，回车菜单只有改状态 */
  isItem?: boolean
  /** 在多选的范围里 */
  isSelected?: boolean
  /** 标题前面的灰色小记号，比如后来的对话自动了结的「自动」 */
  tag?: string
  lines: TreeLine[]
}

export type MenuItem = { id: string; label: string; color?: string }

export type TreeProps = {
  rows: TreeRow[]
  height: number
  empty?: string
  menu: MenuItem[]
  itemMenu: MenuItem[]
  /** tabs：键盘在视图栏上，←→ 和数字选视图、⏎ 进入；tree：光标只在这个视图的行里走 */
  scope?: 'tabs' | 'tree'
  /** 滚轮在面板上滚过的格数，一直累加；树看它和上次差多少，就往下（正）或往上（负）翻几行 */
  wheel?: number
  /** 现在是哪个视图：树看它换没换，换了（或刚画出来）就算刚打开这个视图 */
  view?: View
  /** 光标在这个视图的最新一行（默认状态）：刚打开视图时树把它放到窗口中间 */
  follow?: boolean
}

// ---------- 刻度尺：整场会话一轮一格 ----------

/**
 * 一格的高低（0～7，对应 ▁▂▃▄▅▆▇█）：了结的最矮，还开着的高一点，等我的更高，光标所在那一轮顶满。
 * 桌面版悬停时在这个基础上往上加，像 Dock 那样鼓起来。isLive：这一格里有还在跑的那一轮，跑完时刻度尺让它闪一下
 */
export type Tick = { id: string; turns: string; title: string; color: string; height: number; isAt: boolean; isLive: boolean }

/** columns：刻度尺那块区域有多宽，用来算一格放多宽；客户端模块头一次画的时候还量不到自己多宽 */
export type RulerProps = { ticks: Tick[]; isHover: boolean; columns: number }

/** 光标所在的那一轮：光标在「需要我做」的条目、子任务、「…」上时，往上找到它属于的那一轮 */
export const turnOf = (list: readonly Block[], key: string | null) => {
  if (key === null) return undefined
  let b = list.find(one => one.id === (moreRunId(key) ?? parseKey(key).blockId))
  while (b !== undefined && b.kind !== 'turn') b = b.parent === null ? undefined : list.find(one => one.id === b!.parent)
  return b?.id
}

/** 刻度尺最多铺多宽：右边总留五分之一、至少 4 列的空，轮数再多也不铺满 */
export const rulerRoom = (columns: number) => Math.max(1, columns - Math.max(4, Math.ceil(columns / 5)))

/** 刻度尺的格子：一轮一格，按轮次排；轮数比格子多时几轮并一格，挑最要紧的那轮代表它们（等我的 > 还开着的 > 最后一轮） */
export const rulerTicks = (list: readonly Block[], cursorKey: string | null, columns: number): Tick[] => {
  const turns = list.filter(b => b.kind === 'turn').sort((a, b) => a.turn - b.turn)
  const per = Math.max(1, Math.ceil(turns.length / rulerRoom(columns)))
  const at = turnOf(list, cursorKey)
  const ticks: Tick[] = []
  for (let i = 0; i < turns.length; i += per) {
    const group = turns.slice(i, i + per)
    const b = group.find(hasOpenForMe) ?? group.find(one => isOpenStatus(one.status)) ?? group.at(-1)!
    const isAt = group.some(one => one.id === at)
    ticks.push({
      id: b.id,
      turns: group.length === 1 ? `#${b.turn}` : `#${group[0]!.turn}–#${group.at(-1)!.turn}`,
      title: b.title === '' ? UNTITLED : b.title,
      color: STATUS_INFO[b.status].color,
      height: isAt ? 7 : hasOpenForMe(b) ? 4 : isOpenStatus(b.status) ? 2 : 0,
      isAt,
      isLive: group.some(one => one.live !== undefined),
    })
  }
  return ticks
}

/** 视图里最新的一行（最底下那条不是只当上下文的）：光标的默认位置，也就是正在做的事 */
export const latestKey = (rows: readonly Row[]) => rows.filter(r => !r.isContext).at(-1)?.key

export const toTreeRows = (rows: readonly Row[], v: View, open: readonly string[], cursor: string | null, now = 0, selected: readonly string[] = [], stale: ReadonlySet<string> = NO_STALE): TreeRow[] =>
  rows.map(row => {
    const b = row.block
    const st = row.item?.status ?? b.status
    const info = STATUS_INFO[st]
    const isOpen = isOpenStatus(st)
    const common = {
      key: row.key,
      prefix: row.prefix,
      cont: row.cont,
      isGap: row.isGap,
      statusColor: info.color,
      isOpen,
      isSpinning: st === 'DOING',
      isAt: row.key === cursor,
      isClosed: !isOpen && b.live === undefined,
      isCanceled: st === 'CANCELLED',
      ...(selected.includes(row.key) ? { isSelected: true } : {}),
    }
    if (row.item !== undefined) {
      const isAuto = b.needsMeAuto?.[row.item.index] != null
      return { ...common, isItem: true, arrow: ITEM_MARK, status: statusText(st), ...(isAuto ? { tag: AUTO_TAG } : {}), title: row.item.text, isContext: false, lines: [] }
    }
    if (row.more !== undefined) return { ...common, arrow: '▸', status: '…', isOpen: false, isClosed: true, title: moreTitle(row), isContext: false, lines: [] }
    const badge = KIND_BADGE[b.kind]
    const lines = row.isContext ? [] : blockLines(b, v, open.includes(b.id), now, stale)
    return {
      ...common,
      arrow: row.hasChildren ? (row.isFolded ? '▸' : '▾') : '•',
      status: b.isPending ? `${glyph('note')} …` : statusText(st),
      ...(badge === undefined ? {} : { badge }),
      ...(b.autoResolved === undefined ? {} : { tag: AUTO_TAG }),
      title: titleIn(b, v) || UNTITLED,
      isContext: row.isContext,
      lines: lines.map(line => ({
        text: line.bullet === true ? (line.parts[0]?.text ?? '') : lineText(line),
        ...(line.color === undefined ? {} : { color: line.color }),
        ...(line.level === 1 ? { level: 1 as const } : {}),
        ...(line.bullet === true ? { isBullet: true } : {}),
      })),
    }
  })

/**
 * 按终端格子宽度折行。中文可以在任意字之间断开；英文单词尽量不拆，单词比一行还长才硬断。
 * 终端自己的折行只认空格，一长串中文会被当成一个词整段挪到下一行，留下一大片空白
 */
export const wrapCells = (text: string, width: number): string[] => {
  const room = Math.max(4, width)
  const out: string[] = []
  let line = ''
  let used = 0
  // 当前行末尾那个还没写完的英文单词从哪开始（-1：末尾不是英文单词）
  let wordAt = -1
  for (const ch of text) {
    const w = cellWidth(ch)
    const isWord = /[A-Za-z0-9_./:@#%+-]/.test(ch)
    if (used + w > room && line !== '') {
      if (isWord && wordAt > 0) {
        // 把没写完的单词整个挪到下一行
        const carry = line.slice(wordAt)
        out.push(line.slice(0, wordAt).trimEnd())
        line = carry
      } else {
        out.push(line.trimEnd())
        line = ''
      }
      if (ch === ' ' && line === '') {
        used = 0
        wordAt = -1
        continue
      }
      used = cellWidth(line)
      wordAt = isWord && line !== '' ? 0 : -1
    }
    if (isWord) {
      if (wordAt < 0) wordAt = line.length
    } else wordAt = -1
    line += ch
    used += w
  }
  out.push(line)
  return out
}

/** 估算一串按钮排成几行，用来算树视图还剩多少高度 */
export const estimateWrappedRows = (labels: readonly string[], columns: number) => {
  let rows = 1
  let used = 0
  for (const label of labels) {
    const w = cellWidth(label)
    if (used > 0 && used + 1 + w > columns) {
      rows++
      used = w
    } else used += (used > 0 ? 1 : 0) + w
  }
  return rows
}

/** 一段文字在给定宽度下大约占几行（中日韩文字占两格） */
export const textRows = (text: string, columns: number) => Math.max(1, Math.ceil(cellWidth(text) / Math.max(4, columns)))

