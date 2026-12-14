// Solana transactions used by the app and by the Blink (Solana Action).
import { Buffer } from 'buffer';
import { Connection, PublicKey, SystemProgram, Transaction, TransactionInstruction, LAMPORTS_PER_SOL } from '@solana/web3.js';

export const MEMO_PROGRAM = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
export const rpcUrl = () => process.env.NEXT_PUBLIC_SOLANA_RPC || 'https://api.mainnet-beta.solana.com';

/** "Stamp onchain": writes the receipt's signed summary hash to Solana with the Memo program. */
export function stampInstruction(signer: PublicKey, owner: string, shareHash: string) {
  return new TransactionInstruction({
    programId: MEMO_PROGRAM,
    keys: [{ pubkey: signer, isSigner: true, isWritable: false }],
    data: Buffer.from(`receipts:v1:${owner}:${shareHash}`, 'utf8'),
  });
}

export function tipInstruction(from: PublicKey, to: string, solAmount: number) {
  return SystemProgram.transfer({ fromPubkey: from, toPubkey: new PublicKey(to), lamports: Math.round(solAmount * LAMPORTS_PER_SOL) });
}

export async function buildTx(payer: PublicKey, ixs: TransactionInstruction[], connection = new Connection(rpcUrl(), 'confirmed')) {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
  const tx = new Transaction({ feePayer: payer, blockhash, lastValidBlockHeight });
  tx.add(...ixs);
  return tx;
}
