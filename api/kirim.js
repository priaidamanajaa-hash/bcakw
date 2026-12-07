export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method tidak diizinkan' });
  }

  const { bankCode, accountNumber, accountName, amount, externalId } = req.body;
  const secretKey = process.env.XENDIT_SECRET_KEY;

  if (!secretKey) {
    return res.status(500).json({ error: 'XENDIT_SECRET_KEY belum diatur di Vercel' });
  }

  try {
    const authHeader = 'Basic ' + Buffer.from(secretKey + ':').toString('base64');

    const response = await fetch('https://xendit.co', {
      method: 'POST',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        external_id: externalId,
        amount: amount,
        bank_code: bankCode,
        account_holder_name: accountName,
        account_number: accountNumber,
        description: 'Transfer dari BCA KW'
      })
    });

    const data = await response.json();
    return res.status(response.status).json(data);
  } catch (error) {
    return res.status(500).json({ error: 'Gagal menghubungi server Xendit' });
  }
}
