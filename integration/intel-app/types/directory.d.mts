import type {FeasibilityDb} from './types.mjs';
export const COVERAGE:string;
export const SEARCH_PATH:string;
export function directoryGuide():unknown;
export function directorySearch(db:FeasibilityDb,input?:unknown,options?:{fetch?:(url:string,init?:RequestInit)=>Promise<Response>;base?:string;token?:string;premium?:boolean;wait?:number;poll?:number}):Promise<unknown>;
