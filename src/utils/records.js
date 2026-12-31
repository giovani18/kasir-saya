// Aturan bentuk data produk & transaksi, dipakai bersama oleh form, database, dan cadangan.

export const normalizeProduct = (product) => {
  const { price, variants, ...rest } = product;
  const base = { ...rest, name: String(product.name ?? '').trim(), category: String(product.category ?? '').trim() };
  if (product.type === 'multi') {
    return {
      ...base,
      variants: (variants || []).map((v) => ({ ...v, name: String(v.name ?? '').trim(), price: Number(v.price) })),
    };
  }
  return { ...base, type: 'single', price: Number(price) };
};

const isValidPrice = (price) => Number.isSafeInteger(price) && price > 0;

/** Pesan kesalahan untuk produk yang sudah dinormalisasi, atau null bila valid. */
export const getProductError = (product) => {
  if (!product.name) return 'Nama produk wajib diisi';
  if (product.type === 'single') {
    return isValidPrice(product.price) ? null : 'Harga harus berupa angka bulat lebih dari 0';
  }
  if (product.variants.length === 0) return 'Produk harus memiliki minimal satu varian';
  if (product.variants.some((v) => !v.name)) return 'Nama varian wajib diisi';
  if (product.variants.some((v) => !isValidPrice(v.price))) return 'Harga varian harus berupa angka bulat lebih dari 0';
  const names = product.variants.map((v) => v.name.toLowerCase());
  if (new Set(names).size !== names.length) return 'Nama varian tidak boleh sama';
  return null;
};

// Transaksi lama menyimpan kasir sebagai cashier_username / cashier_name.
export const normalizeTransaction = ({ cashier_username, cashier_name, ...tx }) => ({
  ...tx,
  cashierUsername: tx.cashierUsername ?? cashier_username,
  cashierName: tx.cashierName ?? cashier_name,
});
