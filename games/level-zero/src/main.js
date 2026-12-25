import { party } from '../../../hub/kit.js'; import { startTV } from './tv.js'; import { startPhone } from './phone.js';
if (!party.hub) location.replace('/' + (party.code ? '?r=' + party.code : '')); else if (party.tv) startTV(); else startPhone();
