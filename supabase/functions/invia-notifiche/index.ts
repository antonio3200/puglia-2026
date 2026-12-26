import { daDeno } from '../_shared/ambiente.ts';
import { gestisci } from './handler.ts';

const ambiente = daDeno();
Deno.serve((req) => gestisci(req, ambiente));
