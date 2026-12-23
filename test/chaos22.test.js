import test from 'node:test';
import { chaos } from './chaos.mjs';

test('she survives chaos, seed 22', () => chaos(22, 12000));
