import type {FeasibilityDb} from './types.mjs';
export function deliverMail(db:FeasibilityDb,send:Function,options?:{limit?:number;logo?:string;now?:()=>Date}):Promise<unknown>;
export function scheduleWeekly(db:FeasibilityDb,options?:{origin?:string;now?:Date}):Promise<unknown>;
export function resendSender(options:{apiKey:string;from?:string;fetch?:typeof fetch}):Function;
