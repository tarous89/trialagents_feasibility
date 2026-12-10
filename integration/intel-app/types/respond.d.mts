import type {FeasibilityDb} from './types.mjs';
export function respond(db:FeasibilityDb,options:{origin?:string}):(user:unknown,request:unknown)=>Promise<unknown>;
