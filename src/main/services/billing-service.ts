import Database from 'better-sqlite3';

export function createBillingService(db: Database.Database) {
  const upsertBilling = (payload: {
    customerId: number;
    receivableAmount: number;
    receivedAmount: number;
    dueDate?: string;
    collectionStatus?: string;
  }) => {
    if (!Number.isFinite(payload.receivableAmount) || payload.receivableAmount < 0) {
      throw new Error('應收金額格式不正確');
    }
    if (!Number.isFinite(payload.receivedAmount) || payload.receivedAmount < 0) {
      throw new Error('已收金額格式不正確');
    }

    db.prepare(
      `
      INSERT INTO customer_billings (
        customer_id,
        receivable_amount,
        received_amount,
        due_date,
        collection_status,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(customer_id)
      DO UPDATE SET
        receivable_amount = excluded.receivable_amount,
        received_amount = excluded.received_amount,
        due_date = excluded.due_date,
        collection_status = excluded.collection_status,
        updated_at = CURRENT_TIMESTAMP
      `
    ).run(
      payload.customerId,
      payload.receivableAmount,
      payload.receivedAmount,
      payload.dueDate || null,
      payload.collectionStatus || 'normal'
    );

    return getBillingByCustomerId(payload.customerId);
  };

  const getBillingByCustomerId = (customerId: number) => {
    const row = db
      .prepare(
        `
        SELECT
          customer_id,
          receivable_amount,
          received_amount,
          due_date,
          collection_status,
          updated_at
        FROM customer_billings
        WHERE customer_id = ?
        `
      )
      .get(customerId) as
      | {
          customer_id: number;
          receivable_amount: number;
          received_amount: number;
          due_date: string | null;
          collection_status: string;
          updated_at: string;
        }
      | undefined;

    if (!row) {
      return {
        customerId,
        receivableAmount: 0,
        receivedAmount: 0,
        unreceivedAmount: 0,
        dueDate: null,
        collectionStatus: 'normal',
        updatedAt: null
      };
    }

    return {
      customerId: row.customer_id,
      receivableAmount: row.receivable_amount,
      receivedAmount: row.received_amount,
      unreceivedAmount: row.receivable_amount - row.received_amount,
      dueDate: row.due_date,
      collectionStatus: row.collection_status,
      updatedAt: row.updated_at
    };
  };

  return {
    upsertBilling,
    getBillingByCustomerId
  };
}
