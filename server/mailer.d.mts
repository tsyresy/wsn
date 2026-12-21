import type {Transporter,SendMailOptions} from 'nodemailer';
import type {Notice} from './mailRules.ts';
export function googleTransport(env:NodeJS.ProcessEnv):Transporter;
export function compose(to:string,items:Notice[],test?:boolean):SendMailOptions;
