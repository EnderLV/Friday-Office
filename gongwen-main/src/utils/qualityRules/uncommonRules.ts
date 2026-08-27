import type { TextRule } from './types'

const UNCOMMON_PAIRS: readonly (readonly [string, string])[] = [
  ['裏', '里'], ['於', '于'], ['祕', '秘'], ['佈', '布'], ['衞', '卫'], ['卽', '即'], ['旣', '既'], ['麽', '么'],
  ['爲', '为'], ['與', '与'], ['並', '并'], ['會', '会'], ['發', '发'], ['臺', '台'], ['後續', '后续'], ['檔案', '档案'],
  ['資訊', '信息'], ['聯繫', '联系'], ['規範', '规范'], ['辦法', '办法'], ['機關', '机关'], ['審核', '审核'], ['彙總', '汇总'],
  ['簽發', '签发'], ['權限', '权限'], ['網絡', '网络'], ['軟件', '软件'], ['數據', '数据'], ['帳號', '账号'], ['証明', '证明'],
]

export const UNCOMMON_RULES: readonly TextRule[] = UNCOMMON_PAIRS.map(
  ([term, replacement], index) => ({
    id: `uncommon-${String(index + 1).padStart(3, '0')}`,
    term,
    replacement,
    suggestion: replacement,
    category: 'uncommon',
    severity: 'low',
    safeFixable: false,
    message: '疑似繁体、异体或不常用写法',
  }),
)

