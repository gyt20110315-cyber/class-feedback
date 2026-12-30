// V2.5.1 shares the exact same language preference and UI with legacy pages.
import './echo-language.js?v=251';
const shared=window.EchoLanguage;
export const lang=shared.lang;
export const L=shared.L;
export const groupName=g=>L(g+' 组','Group '+g);
export const errorText=shared.t;
export function switcher(){shared.init()}
