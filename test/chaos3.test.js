import test from 'node:test';
import { chaos } from './chaos.mjs';

test('she survives chaos, seed 3', () => chaos(3, 12000));
