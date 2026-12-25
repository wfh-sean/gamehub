import { phoneSocket } from './net.js'; window.io = () => phoneSocket((window.NL_MODE === 'board' ? 'north-pole-party' : 'naughty-list') + '-v1');
