export const claudeResource:string;
export const chatgptResource:string;
export function protectedResource(issuer?:string,audience?:string):Response;
export function feasibilityHttp(options:{authorize:(token:string,audience:string)=>Promise<unknown>;run:(user:any,request:any,source?:string)=>Promise<unknown>;readWidget?:()=>Promise<string>;audience?:string;version?:string;contextKey?:string;fetcher?:(url:string,init?:RequestInit)=>Promise<Response>}):(request:Request)=>Promise<Response>;
