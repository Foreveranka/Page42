# Page42 demo kaydının dayanakları

## 26 Aralık 2026 · Live

Kayıt sırasında uygulamanın gösterdiği sorgu zamanı **2026-12-26 18:12:40.182 UTC**. Temiz Chrome oturumunda giriş yapmadan, yerel Vite sunucusunda 17426 numaralı bağlantı noktasını kullandım. Başlangıç 6456930 dahil, bitiş 6456940 hariç. Rapor 10 bağlı defter başlığı ve taranan 445 işlem gösterdi. Başarılı klasik ödeme sayısı 18.

| Kayıttaki adım | Beklenen | Kaydedilen | Eşleşen | Sonuç |
| --- | ---: | ---: | ---: | --- |
| Horizon karşılaştırması | 18 | 18 | 18 | PASS |
| Yerel kopyadan bir işlemi çıkarma | 18 | 17 | 17 | FAIL |
| Horizon satırlarını geri yükleme | 18 | 18 | 18 | PASS |

İlk sonuçtan sonra tarayıcıyı çevrimdışı yaptım. Eksik işlem ve eksik ödeme uyarıları aynı yerel değişikliğe ait. Testnet üzerinde işlem gönderilmedi. Ağdaki veriler değişmedi. Kayıtta sağlayıcı bekleme süresi 6,819 saniyeden 4,8 saniyeye kısaltıldı. Bu süre bir performans ölçümü olarak kullanılmamalı.

- [Kayıt sırasındaki uygulama çıktıları](LIVE-RESULTS.txt) ve [tarayıcı kontrolleri](record.mjs) sonuçların birincil dayanaklarıdır. [Live bileşeni](../web/Live.tsx) kullanıcı arayüzünü, [veri okuma ve karşılaştırma kodu](../src/live.ts) kapsamı ve yerel simülasyonu gösterir.
- 26 Aralık 2026 tarihinde kullanılan Horizon sınırları [6456929](https://horizon-testnet.stellar.org/ledgers/6456929) ve [6456939](https://horizon-testnet.stellar.org/ledgers/6456939) idi. [Ödeme sorgusu](https://horizon-testnet.stellar.org/payments?order=asc&limit=200&cursor=27732303182561280) başlangıç imlecini kullanır. Uygulama bitiş sınırını ve klasik ödeme filtresini ayrıca uygular.
- 26 Aralık 2026 tarihinde incelenen Stellar belgeleri [RPC getLedgers](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getLedgers) ve [Horizon List All Payments](https://developers.stellar.org/docs/data/apis/horizon/api-reference/list-all-payments) yöntemlerini açıklar. Sağlayıcıların geçmiş saklama süreleri nedeniyle aynı aralığa daha sonra erişilemeyebilir. Sonuç yalnızca bu aralık ve ödeme türü için geçerlidir.

## 13 Aralık 2026 · Sabit örnek

[Arşiv kaynağı](../fixtures/README.md) ve [referans sabiti](../src/trust.ts) 6217200–6217969 aralığındaki örneğe aittir. Açılıştaki Playground sahneleri bu sabit örneği kullanır. 26 Aralık 2026 tarihinde aşağıdaki kontrolleri yerel dosyalar üzerinde yaptım.

- [Senaryo](../src/scenarios.ts) bir alıcının 2 XLM tutarındaki kaydını başka bir alıcının aynı tutardaki kaydıyla değiştiriyor. İki tarafta da 1.535 satır var. Adayın 1.534 benzersiz anahtarı var ve 1.533 kayıt tam eşleşiyor.
- [Arşivdeki işlem](../public/envelopes.json) için CLI denetimi 6217204 numaralı defterde başarılı 31 operasyon gösterdi. Ödemelerin sıfırdan başlayan indisleri 9, 24 ve 27. İşlem çıkarıldığında 1.532 satır kalıyor.
- [Hatalı işlemci](../examples/broken.ts) işlem başına ilk ödemeyi tutunca 485 ödeme eksik kalıyor. [Düzeltilmiş örnek](../examples/fixed.ts) tüm 1.535 ödemeyi eşleştiriyor. Playground'daki sıfırlama yalnızca örnek veriyi değiştiriyor.
- [Senaryo testleri](../tests/scenarios.test.ts) ve [CLI testleri](../tests/cli.test.ts) birlikte çalıştırıldığında 28 test geçti.

[Live testlerinde](../tests/live.test.ts) aynı pencerenin yerel kaydıyla çalışan 18 test de geçti. Bu testlerdeki tekrar oynatma, videoda 26 Aralık 2026 tarihinde yapılan gerçek ağ sorgusundan ayrıdır. Çıktı denetimi 90 saniye, 1.920 × 1.080 çözünürlük, 2.250 kare ve sesle birlikte 25 İngilizce altyazı doğruladı.

Arşivdeki işlem için kullanılan salt okunur komut aşağıdadır.

```sh
node --import tsx src/cli.ts inspect 9a9f99fa09f6c1b833f47ee1ac9e10f47d794de2a0624da685ad0f63045f4992
```
