# Oyun geçmişinde yüzler (6 Aralık)

**Karar (proje sahibi):** oyun geçmişinde bir masayı açınca kişiler masada nasıl göründüyse öyle görünür: anonim kişi kapsülüyle, profilli kişi adı ve fotoğrafıyla. Önceden sıraya göre riso kankiler çiziliyordu.

**Kural 4'e etkisi:** profilli kişinin fotoğrafı artık masa bittikten sonra da o masadaki kişilerin geçmişinde görünür. Profilin geri kalanı (yaş, kapak, biyografi, rozetler) ve profil kimliği gitmez.

**Nasıl:**

- Anonim kişi: oturduğu koltuğun kapsülü (`room_members.look`) kayda yazılır (`play_history.other_look`); sonradan kapsülünü değiştirse de geçmişte masadaki hâli kalır. Eski kayıtlar, masa satırı duruyorsa ondan dolduruldu.
- Profilli kişi: `friends/history-photos` okuyanın kendi kayıtları için fotoğrafı kayıt kimliğiyle ve bir saat imzalı verir. Fotoğraf değişince eski dosya silindiği için gösterilen bugünkü fotoğraftır.
- Fotoğraf gizliyse (moderasyon), hesap silindiyse ya da okuyan o profilli kimliği engellediyse (`private.block_hides`) fotoğraf gitmez; yüz adın baş harfidir.
- Fotoğraflar telefonda saklanmaz (okuma önbelleğinin dışında; imzalı adres bir saatte biter).
