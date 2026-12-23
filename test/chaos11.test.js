import test from 'node:test';
import { chaos } from './chaos.mjs';

test('she survives chaos, seed 11', () => chaos(11, 12000));
