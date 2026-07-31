import { facebookConnector, instagramConnector } from './meta';
import { glooConnector } from './gloo';
import { mailchimpConnector } from './mailchimp';
import { pcoConnector } from './pco';
import { quickbooksConnector } from './quickbooks';
import type { Connector } from './types';
import { vimeoConnector } from './vimeo';
import { websiteConnector } from './website';
import { youtubeConnector } from './youtube';

export const CONNECTORS: Connector[] = [
  quickbooksConnector,
  pcoConnector,
  mailchimpConnector,
  websiteConnector,
  youtubeConnector,
  vimeoConnector,
  facebookConnector,
  instagramConnector,
  glooConnector,
];

export * from './types';
