import type { SensitiveRule } from './types'

const SENSITIVE_TERMS: readonly (readonly [string, 'high' | 'medium', string])[] = [
  ['内部资料', 'high', '确认是否适合对外流转'], ['不得外传', 'medium', '确认是否适合对外流转'], ['涉密', 'high', '确认密级和流转范围'],
  ['绝密', 'high', '确认密级和保密措施'], ['机密', 'high', '确认密级和保密措施'], ['秘密文件', 'high', '确认密级和保密措施'],
  ['商业秘密', 'high', '确认授权范围并采取脱敏措施'], ['身份证号', 'high', '确认是否需要脱敏'], ['银行卡号', 'high', '确认是否需要脱敏'],
  ['手机号码', 'medium', '确认是否需要脱敏'], ['家庭住址', 'high', '确认是否需要脱敏'], ['个人隐私', 'medium', '确认是否需要脱敏或删除'],
  ['护照号码', 'high', '确认是否需要脱敏'], ['社会保障号', 'high', '确认是否需要脱敏'], ['人脸信息', 'high', '确认生物识别信息使用范围'],
  ['指纹信息', 'high', '确认生物识别信息使用范围'], ['登录密码', 'high', '不得在正文中暴露凭据'], ['验证码', 'high', '不得在正文中暴露临时凭据'],
  ['访问密钥', 'high', '不得在正文中暴露访问凭据'], ['API密钥', 'high', '不得在正文中暴露访问凭据'], ['未公开数据', 'medium', '确认公开和流转范围'],
  ['敏感数据', 'high', '确认授权范围并采取脱敏措施'], ['内部账号', 'medium', '确认账号信息是否需要隐藏'], ['内部网址', 'medium', '确认是否适合对外流转'],
]

export const SENSITIVE_RULES: readonly SensitiveRule[] = SENSITIVE_TERMS.map(
  ([term, severity, suggestion], index) => ({
    id: `sensitive-${String(index + 1).padStart(3, '0')}`,
    term,
    replacement: '〔敏感表达待核〕',
    suggestion,
    category: 'sensitive',
    severity,
    safeFixable: false,
    message: '敏感表达提醒',
  }),
)
