const DB_URL = "https://bca-kw-default-rtdb.asia-southeast1.firebasedatabase.app/";

let currentUser = localStorage.getItem('bcaKwUser') || null;
let userData = null;

function formatRupiah(angka) {
  return 'Rp ' + angka.toLocaleString('id-ID');
}

// Pindah tab Login / Register
function switchAuth(mode) {
  document.getElementById('tab-login').classList.toggle('active', mode === 'login');
  document.getElementById('tab-register').classList.toggle('active', mode === 'register');
  document.getElementById('form-login').style.display = mode === 'login' ? 'block' : 'none';
  document.getElementById('form-register').style.display = mode === 'register' ? 'block' : 'none';
}

// Ubah tampilan form sesuai jenis transaksi
function ubahPlaceholder() {
  const jenis = document.getElementById('jenis-transaksi').value;
  const inputTujuan = document.getElementById('tujuan');
  const selectBank = document.getElementById('bank-tujuan');
  
  selectBank.style.display = (jenis === 'antarbank') ? 'block' : 'none';

  if (jenis === 'transfer') {
    inputTujuan.placeholder = 'Masukkan No. Rekening BCA KW Tujuan';
  } else if (jenis === 'antarbank') {
    inputTujuan.placeholder = 'Masukkan No. Rekening / No. HP Tujuan';
  } else if (jenis === 'tarik') {
    inputTujuan.placeholder = 'Lokasi ATM / Keterangan (Misal: ATM Indomaret)';
  } else {
    inputTujuan.placeholder = 'Keterangan Top Up (Misal: Setor Tunai)';
  }
}

// 1. DAFTAR AKUN BARU
async function registerUser() {
  const nama = document.getElementById('reg-nama').value.trim();
  const username = document.getElementById('reg-user').value.trim().toLowerCase();
  const password = document.getElementById('reg-pass').value.trim();
  const pin = document.getElementById('reg-pin').value.trim();

  if (!nama || !username || !password || pin.length !== 6) {
    alert('Lengkapi semua data dan pastikan PIN terdiri dari 6 angka!');
    return;
  }

  try {
    const cek = await fetch(`${DB_URL}users/${username}.json`);
    const ada = await cek.json();
    if (ada !== null) {
      alert('Username sudah terdaftar! Gunakan username lain.');
      return;
    }

    const noRek = Math.floor(10000000 + Math.random() * 90000000).toString();

    const akunBaru = {
      nama: nama,
      username: username,
      password: password,
      pin: pin,
      noRek: noRek,
      saldo: 5000000
    };

    await fetch(`${DB_URL}users/${username}.json`, {
      method: 'PUT',
      body: JSON.stringify(akunBaru)
    });

    alert(`Pendaftaran Berhasil!\nNo. Rekening Anda: ${noRek}\nSilakan Login.`);
    switchAuth('login');
  } catch (err) {
    alert('Gagal terhubung ke database Firebase! Pastikan koneksi internet aktif.');
  }
}

// 2. LOGIN AKUN
async function loginUser() {
  const username = document.getElementById('login-user').value.trim().toLowerCase();
  const password = document.getElementById('login-pass').value.trim();

  if (!username || !password) {
    alert('Masukkan username dan password!');
    return;
  }

  try {
    const res = await fetch(`${DB_URL}users/${username}.json`);
    const data = await res.json();

    if (data === null || data.password !== password) {
      alert('Username atau Password salah!');
      return;
    }

    currentUser = username;
    localStorage.setItem('bcaKwUser', username);
    muatDataUser();
  } catch (err) {
    alert('Gagal terhubung ke server database.');
  }
}

// 3. LOGOUT
function logoutUser() {
  localStorage.removeItem('bcaKwUser');
  currentUser = null;
  userData = null;
  document.getElementById('dashboard-section').style.display = 'none';
  document.getElementById('auth-section').style.display = 'block';
}

// 4. MUAT DATA NASABAH & MUTASI
async function muatDataUser() {
  if (!currentUser) return;

  document.getElementById('auth-section').style.display = 'none';
  document.getElementById('dashboard-section').style.display = 'block';
  document.getElementById('saldo-display').innerText = 'Memuat...';

  try {
    const res = await fetch(`${DB_URL}users/${currentUser}.json`);
    userData = await res.json();

    if (!userData) {
      logoutUser();
      return;
    }

    document.getElementById('user-nama').innerText = userData.nama;
    document.getElementById('user-rek').innerText = userData.noRek;
    document.getElementById('saldo-display').innerText = formatRupiah(userData.saldo);

    const listEl = document.getElementById('daftar-mutasi');
    listEl.innerHTML = '';

    const mutasiList = userData.mutasi ? Object.values(userData.mutasi).reverse() : [];
    if (mutasiList.length === 0) {
      listEl.innerHTML = '<p class="empty-msg">Belum ada riwayat transaksi.</p>';
      return;
    }

    mutasiList.forEach(item => {
      const li = document.createElement('li');
      const tanda = item.tipe === 'masuk' ? '+' : '-';
      li.innerHTML = `
        <div>
          <strong>${item.ket}</strong><br>
          <small style="color:#64748b">${item.waktu}</small>
        </div>
        <span class="${item.tipe}">${tanda} ${formatRupiah(item.nominal)}</span>
      `;
      listEl.appendChild(li);
    });
  } catch (err) {
    alert('Gagal memuat data akun.');
  }
}

// 5. PROSES SEMUA JENIS TRANSAKSI
async function prosesTransaksi() {
  const jenis = document.getElementById('jenis-transaksi').value;
  const bankTujuan = document.getElementById('bank-tujuan').value;
  const tujuan = document.getElementById('tujuan').value.trim();
  const nominal = parseInt(document.getElementById('nominal').value);
  const pin = document.getElementById('pin').value.trim();

  if (pin !== userData.pin) {
    alert('Transaksi Gagal! PIN m-BCA KW Anda salah.');
    return;
  }

  if (!tujuan || isNaN(nominal) || nominal <= 0) {
    alert('Harap isi keterangan/tujuan dan nominal dengan benar!');
    return;
  }

  const waktu = new Date().toLocaleString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });

  try {
    if (jenis === 'topup') {
      // 1. TOP UP SALDO SENDIRI
      const saldoBaru = userData.saldo + nominal;
      await fetch(`${DB_URL}users/${currentUser}/saldo.json`, {
        method: 'PUT',
        body: JSON.stringify(saldoBaru)
      });
      await fetch(`${DB_URL}users/${currentUser}/mutasi.json`, {
        method: 'POST',
        body: JSON.stringify({ tipe: 'masuk', ket: `Top Up: ${tujuan}`, nominal, waktu })
      });
      alert('Setor Tunai / Top Up Berhasil!');

    } else if (jenis === 'tarik') {
      // 2. TARIK TUNAI TANPA KARTU
      if (nominal > userData.saldo) {
        alert('Saldo tidak mencukupi untuk tarik tunai!');
        return;
      }

      const kodeTarik = Math.floor(100000 + Math.random() * 900000);
      const saldoBaru = userData.saldo - nominal;

      await fetch(`${DB_URL}users/${currentUser}/saldo.json`, {
        method: 'PUT',
        body: JSON.stringify(saldoBaru)
      });
      await fetch(`${DB_URL}users/${currentUser}/mutasi.json`, {
        method: 'POST',
        body: JSON.stringify({ tipe: 'keluar', ket: `Tarik Tunai (${tujuan}) - Kode: ${kodeTarik}`, nominal, waktu })
      });

      alert(`Tarik Tunai Berhasil!\n\nKode Transaksi ATM: ${kodeTarik}\nNominal: ${formatRupiah(nominal)}`);

    } else if (jenis === 'antarbank') {
      // 3. TRANSFER ANTAR BANK (BI-FAST + ADMIN Rp 2.500)
      const biayaAdmin = 2500;
      const totalPotong = nominal + biayaAdmin;

      if (totalPotong > userData.saldo) {
        alert(`Saldo tidak mencukupi! Total dibutuhkan (termasuk admin Rp 2.500): ${formatRupiah(totalPotong)}`);
        return;
      }

      const saldoBaru = userData.saldo - totalPotong;

      await fetch(`${DB_URL}users/${currentUser}/saldo.json`, {
        method: 'PUT',
        body: JSON.stringify(saldoBaru)
      });
      await fetch(`${DB_URL}users/${currentUser}/mutasi.json`, {
        method: 'POST',
        body: JSON.stringify({ 
          tipe: 'keluar', 
          ket: `BI-Fast ke ${bankTujuan} (${tujuan}) [Inc. Admin 2.500]`, 
          nominal: totalPotong, 
          waktu 
        })
      });

      alert(`Transfer BI-Fast Berhasil!\n\nBank Tujuan: ${bankTujuan}\nNo. Rek: ${tujuan}\nNominal: ${formatRupiah(nominal)}\nBiaya Admin: Rp 2.500\nTotal Terpotong: ${formatRupiah(totalPotong)}`);

    } else {
      // 4. TRANSFER SESAMA REKENING BCA KW (GRATIS)
      if (nominal > userData.saldo) {
        alert('Saldo tidak mencukupi!');
        return;
      }
      if (tujuan === userData.noRek) {
        alert('Tidak bisa transfer ke rekening sendiri!');
        return;
      }

      const resAll = await fetch(`${DB_URL}users.json`);
      const allUsers = await resAll.json();
      let penerimaKey = null;
      let penerimaData = null;

      for (let key in allUsers) {
        if (allUsers[key].noRek === tujuan) {
          penerimaKey = key;
          penerimaData = allUsers[key];
          break;
        }
      }

      if (!penerimaData) {
        alert('Nomor Rekening tujuan tidak ditemukan di BCA KW!');
        return;
      }

      await fetch(`${DB_URL}users/${currentUser}/saldo.json`, {
        method: 'PUT',
        body: JSON.stringify(userData.saldo - nominal)
      });
      await fetch(`${DB_URL}users/${currentUser}/mutasi.json`, {
        method: 'POST',
        body: JSON.stringify({ tipe: 'keluar', ket: `Transfer ke ${penerimaData.nama} (${tujuan})`, nominal, waktu })
      });

      await fetch(`${DB_URL}users/${penerimaKey}/saldo.json`, {
        method: 'PUT',
        body: JSON.stringify(penerimaData.saldo + nominal)
      });
      await fetch(`${DB_URL}users/${penerimaKey}/mutasi.json`, {
        method: 'POST',
        body: JSON.stringify({ tipe: 'masuk', ket: `Transfer dari ${userData.nama} (${userData.noRek})`, nominal, waktu })
      });

      alert(`Transfer Sesama BCA KW ke ${penerimaData.nama} (${tujuan}) Berhasil!`);
    }

    document.getElementById('tujuan').value = '';
    document.getElementById('nominal').value = '';
    document.getElementById('pin').value = '';
    muatDataUser();
  } catch (err) {
    alert('Terjadi kesalahan saat memproses transaksi.');
  }
}

if (currentUser) {
  muatDataUser();
}
