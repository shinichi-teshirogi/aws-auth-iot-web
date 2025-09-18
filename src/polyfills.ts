// src/polyfills.ts
import 'process/browser';
import { Buffer } from 'buffer';

if (typeof (window as any).global === 'undefined') {
  (window as any).global = window;
}
(window as any).Buffer = (window as any).Buffer || Buffer;
(window as any).process = (window as any).process || require('process/browser');
