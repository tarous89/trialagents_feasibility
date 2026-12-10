import type {FeasibilityDb} from './types.mjs';
export function stripeBilling(options:{stripeRequest:Function;stripeMode:Function;priceId:Function;origin?:string}):{checkout:Function;webhook:(db:FeasibilityDb,event:unknown)=>Promise<boolean>};
