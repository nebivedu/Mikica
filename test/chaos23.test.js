import test from 'node:test';
import { chaos } from './chaos.mjs';

test('she survives chaos, seed 23', () => chaos(23, 12000));
