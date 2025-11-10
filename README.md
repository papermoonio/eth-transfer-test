# ETH Transfer Compatibility Test

测试 Substrate Revive (revm) 与标准 EVM 在 ETH 转账行为上的兼容性。

## 快速开始

```bash
# 安装依赖
npm install

# 在标准 EVM 上运行测试
npx hardhat test test/transfer-test.js

# 在 Revive 上运行测试
npx hardhat test test/transfer-test.js --network local
```

## 测试架构

### 合约

- **Sender**: 提供 3 种转账方法（transfer, send, call）
- **DoNothingReceiver**: 空的 receive()
- **SimpleReceiver**: 发出事件的 receive()
- **ComplexReceiver**: 执行 SSTORE 的 receive()

### 测试矩阵

| 方法 | → EOA | → DoNothing | → Simple | → Complex |
|------|-------|-------------|----------|-----------|
| transfer() | ✅ | ✅ | ✅ | ❌ |
| send() | ✅ | ✅ | ✅ | ⚠️ |
| call() | ✅ | ✅ | ✅ | ✅ |

**总计**: 12 个测试用例

## 核心发现

### 标准 EVM (Hardhat)

- ✅ transfer() → Contract: **成功**（2300 gas 足够）
- ✅ Gas 消耗: ~35,000 gas
- ✅ receive() 实际成本: ~100 gas (空) / ~1,650 gas (emit)

### Revive

- ❌ transfer() → Contract: **失败**（2300 gas 不够）
- ❌ Gas 消耗: ~1.7B gas（50,000x 标准 EVM）
- ❌ receive() 实际成本: >> 2,300 gas（Substrate 运行时开销）

## 问题总结

1. **transfer()/send() 向合约转账全部失败**
   - 根本原因：Revive 运行时开销导致任何 receive() 都需要 >> 2300 gas
   - 影响：Uniswap v2、WETH 等数千个 DeFi 协议不兼容

2. **巨大的 Gas 消耗**
   - 标准 EVM: 35,000 gas
   - Revive: 1,700,000,000 gas（50,000x）

3. **完全不兼容以太坊生态**
   - 无法直接部署现有合约
   - 需要修改和重新审计所有协议

## 详细报告

- [完整对比报告](COMPARISON_REPORT.md)
- [最终答案](FINAL_ANSWER.md)
- [2300 gas 来源](WHERE_IS_2300.md)
- [Gas 限制执行机制](GAS_LIMIT_ENFORCEMENT.md)

## 推荐修复方案

**方案 1: Revive 特殊处理 2300 gas stipend** ⭐

在 CALL 指令处理中，检测到 `gas_limit == 2300 && value > 0 && to 是合约` 时，自动提供额外的 gas（如 50,000）用于 receive() 执行。

**优点**:
- ✅ 完全兼容现有 WETH 和 DeFi 协议
- ✅ 不需要修改任何智能合约
- ✅ 用户无感知

详见 [COMPARISON_REPORT.md](COMPARISON_REPORT.md)
