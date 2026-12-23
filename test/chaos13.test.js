import test from 'node:test';
import { chaos } from './chaos.mjs';

test('she survives chaos, seed 13', () => chaos(13, 12000));
