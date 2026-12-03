/** @jest-environment node */
import { openTestSql } from './sql-node';
import { runSqlContract } from './sql-contract';

runSqlContract(openTestSql);
