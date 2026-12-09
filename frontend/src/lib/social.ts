export const FACULTY_SOCIAL = {
  email: 'uatbassa@gmail.com',
  whatsappChannelUrl: 'https://whatsapp.com/channel/0029VbDrXrPC6Zvrc50yGt0a',
  whatsappGroupUrl: 'https://chat.whatsapp.com/DQattv1JCJ488xatv78Qut?s=cl&p=a&iam=2',
  tiktokUrl: 'https://tiktok.com/@uatfbas',
  tiktokHandle: '@uatfbas',
  welfareDirectorName: 'Comr. Emmanuel Captain',
  welfareWhatsappNumber: '+234 707 761 0153',
  web3formsEndpoint: 'https://api.web3forms.com/submit',
  web3formsAccessKey: (import.meta.env.VITE_WEB3FORMS_KEY as string | undefined)?.trim() ?? '',
} as const
