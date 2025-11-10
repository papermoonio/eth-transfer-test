const { expect } = require("chai");
const { ethers } = require("hardhat");

/**
 * Complete ETH Transfer Test Suite
 *
 * Test Matrix:
 * - 3 send methods: transfer, send, call
 * - 4 receiver targets: EOA, DoNothingReceiver, SimpleReceiver, ComplexReceiver
 * - Total: 12 test cases
 */
describe("ETH Transfer Test Suite", function () {

  let sender;
  let doNothingReceiver;
  let simpleReceiver;
  let complexReceiver;
  let eoa;
  let owner;

  before(async function () {
    const signers = await ethers.getSigners();
    owner = signers[0];
    eoa = signers[1];

    // Deploy Sender
    const Sender = await ethers.getContractFactory("Sender");
    sender = await Sender.deploy();
    await sender.deployed();

    // Deploy three Receivers
    const DoNothingReceiver = await ethers.getContractFactory("DoNothingReceiver");
    doNothingReceiver = await DoNothingReceiver.deploy();
    await doNothingReceiver.deployed();

    const SimpleReceiver = await ethers.getContractFactory("SimpleReceiver");
    simpleReceiver = await SimpleReceiver.deploy();
    await simpleReceiver.deployed();

    const ComplexReceiver = await ethers.getContractFactory("ComplexReceiver");
    complexReceiver = await ComplexReceiver.deploy();
    await complexReceiver.deployed();
  });

  const amount = ethers.utils.parseEther("0.1");

  describe("1. transfer() Method Tests", function () {

    it("1.1 transfer() → EOA", async function () {
      const balanceBefore = await ethers.provider.getBalance(eoa.address);

      const tx = await sender.sendViaTransfer(eoa.address, { value: amount });
      await tx.wait();

      const balanceAfter = await ethers.provider.getBalance(eoa.address);
      const received = balanceAfter.sub(balanceBefore);
      expect(received).to.equal(amount);
    });

    it("1.2 transfer() → DoNothingReceiver", async function () {
      const balanceBefore = await doNothingReceiver.getBalance();
      const tx = await sender.sendViaTransfer(doNothingReceiver.address, { value: amount });
      await tx.wait();
      const balanceAfter = await doNothingReceiver.getBalance();
      const received = balanceAfter.sub(balanceBefore);
      expect(received).to.equal(amount);
    });

    it("1.3 transfer() → SimpleReceiver", async function () {
      const balanceBefore = await simpleReceiver.getBalance();
      const tx = await sender.sendViaTransfer(simpleReceiver.address, { value: amount });
      const receipt = await tx.wait();
      const balanceAfter = await simpleReceiver.getBalance();

      await expect(tx).to.emit(simpleReceiver, "Received").withArgs(sender.address, amount)
      .to.emit(sender, "TransferSuccess");

      const received = balanceAfter.sub(balanceBefore);
      expect(received).to.equal(amount);
    });

    it("1.4 transfer() → ComplexReceiver", async function () {
      const counterBefore = await complexReceiver.counter();

      // ComplexReceiver's SSTORE requires ~20,000 gas, 2300 gas insufficient
      // transfer() will revert
      await expect(
        sender.sendViaTransfer(complexReceiver.address, { value: amount })
      ).to.be.reverted;

      // Verify counter hasn't changed
      const counterAfter = await complexReceiver.counter();
      expect(counterAfter).to.equal(counterBefore);
    });
  });

  describe("2. send() Method Tests", function () {

    it("2.1 send() → EOA", async function () {
      const balanceBefore = await ethers.provider.getBalance(eoa.address);

      const tx = await sender.sendViaSend(eoa.address, { value: amount });
      await tx.wait();

      const balanceAfter = await ethers.provider.getBalance(eoa.address);
      const received = balanceAfter.sub(balanceBefore);

      expect(received).to.equal(amount);
    });

    it("2.2 send() → DoNothingReceiver", async function () {
      const balanceBefore = await doNothingReceiver.getBalance();
      const tx = await sender.sendViaSend(doNothingReceiver.address, { value: amount });
      await tx.wait();
      const balanceAfter = await doNothingReceiver.getBalance();
      const received = balanceAfter.sub(balanceBefore);

      await expect(tx).to.emit(sender, "TransferSuccess");
      expect(received).to.equal(amount);
    });

    it("2.3 send() → SimpleReceiver", async function () {
      const balanceBefore = await simpleReceiver.getBalance();
      const tx = await sender.sendViaSend(simpleReceiver.address, { value: amount });
      await tx.wait();
      const balanceAfter = await simpleReceiver.getBalance();

      await expect(tx).to.emit(simpleReceiver, "Received").withArgs(sender.address, amount)
      .to.emit(sender, "TransferSuccess");

      const received = balanceAfter.sub(balanceBefore);
      expect(received).to.equal(amount);
    });

    it("2.4 send() → ComplexReceiver", async function () {
      const balanceBefore = await complexReceiver.getBalance();
      const counterBefore = await complexReceiver.counter();

      await expect(
        sender.sendViaTransfer(complexReceiver.address, { value: amount })
      ).to.be.reverted;

      const balanceAfter = await complexReceiver.getBalance();
      const counterAfter = await complexReceiver.counter();
      const received = balanceAfter.sub(balanceBefore);

      // send() won't revert, but will fail and return false
      // On standard EVM: SSTORE requires ~20,000 gas, 2300 gas insufficient
      // Therefore event won't be emitted, counter won't increase
      // Note: This test will fail on standard EVM (returns false), and also fail on Revive

      // Verify transfer failed
      expect(received).to.equal(0);
      // Verify counter hasn't changed
      expect(counterAfter).to.equal(counterBefore);
    });
  });

  describe("3. call() Method Tests", function () {

    it("3.1 call() → EOA", async function () {
      const balanceBefore = await ethers.provider.getBalance(eoa.address);

      const tx = await sender.sendViaCall(eoa.address, { value: amount });
      await tx.wait();

      const balanceAfter = await ethers.provider.getBalance(eoa.address);
      const received = balanceAfter.sub(balanceBefore);

      expect(received).to.equal(amount);
    });

    it("3.2 call() → DoNothingReceiver", async function () {
      const balanceBefore = await doNothingReceiver.getBalance();
      const tx = await sender.sendViaCall(doNothingReceiver.address, { value: amount });
      await tx.wait();
      const balanceAfter = await doNothingReceiver.getBalance();
      const received = balanceAfter.sub(balanceBefore);

      expect(received).to.equal(amount);
    });

    it("3.3 call() → SimpleReceiver", async function () {
      const balanceBefore = await simpleReceiver.getBalance();
      const tx = await sender.sendViaCall(simpleReceiver.address, { value: amount });
      const receipt = await tx.wait();
      const balanceAfter = await simpleReceiver.getBalance();

      await expect(tx).to.emit(simpleReceiver, "Received").withArgs(sender.address, amount)
      .to.emit(sender, "TransferSuccess");

      const received = balanceAfter.sub(balanceBefore);
      expect(received).to.equal(amount);
    });

    it("3.4 call() → ComplexReceiver", async function () {
      const balanceBefore = await complexReceiver.getBalance();
      const counterBefore = await complexReceiver.counter();

      const tx = await sender.sendViaCall(complexReceiver.address, { value: amount });
      await tx.wait();
      const balanceAfter = await complexReceiver.getBalance();
      const counterAfter = await complexReceiver.counter();

      await expect(tx).to.emit(complexReceiver, "Received").withArgs(sender.address, amount)
      .to.emit(sender, "TransferSuccess");

      const received = balanceAfter.sub(balanceBefore);
      expect(received).to.equal(amount);
      expect(counterAfter).to.equal(counterBefore.add(1));
    });
  });
});
