import { useMemo, useState } from "react";

export default function FlowerTable({
  flowers,
  userFlowers,
  profiles,
  onSelectUser,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyOwnedByAnyone, setOnlyOwnedByAnyone] = useState(false);

  const profileMap = useMemo(() => {
    const map = new Map();
    for (const p of profiles) {
      map.set(p.id, p);
    }
    return map;
  }, [profiles]);

  const ownersByFlowerId = useMemo(() => {
    const map = new Map();
    for (const uf of userFlowers) {
      const profile = profileMap.get(uf.user_id);
      if (!profile) continue;
      const list = map.get(uf.flower_id) || [];
      if (!list.some((item) => item.id === profile.id)) {
        list.push(profile);
      }
      map.set(uf.flower_id, list);
    }
    return map;
  }, [userFlowers, profileMap]);

  const filteredFlowers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return flowers
      .map((flower) => {
        const owners = ownersByFlowerId.get(flower.id) || [];
        return {
          ...flower,
          owners,
          ownerCount: owners.length,
        };
      })
      .filter((flower) => {
        if (onlyOwnedByAnyone && flower.ownerCount === 0) return false;
        if (!q) return true;
        const matchesFlower = flower.name.toLowerCase().includes(q);
        const matchesOwner = flower.owners.some((o) =>
          o.username.toLowerCase().includes(q)
        );
        return matchesFlower || matchesOwner;
      });
  }, [flowers, ownersByFlowerId, searchQuery, onlyOwnedByAnyone]);

  return (
    <section>
      <div>
        <h2>AURA Çiçek Envanteri</h2>
        <input
          type="search"
          placeholder="Çiçek veya üye ara..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <label>
          <input
            type="checkbox"
            checked={onlyOwnedByAnyone}
            onChange={(e) => setOnlyOwnedByAnyone(e.target.checked)}
          />
          Sadece en az bir kişide olanlar
        </label>
      </div>

      <table>
        <thead>
          <tr>
            <th>Görsel</th>
            <th>Çiçek Adı</th>
            <th>Kaç Kişide Var</th>
            <th>Kimlerde Var</th>
          </tr>
        </thead>
        <tbody>
          {filteredFlowers.length === 0 ? (
            <tr>
              <td colSpan={4}>Aramayla eşleşen çiçek bulunamadı.</td>
            </tr>
          ) : (
            filteredFlowers.map((flower) => (
              <tr key={flower.id}>
                <td>
                  {flower.image_url ? (
                    <img
                      src={flower.image_url}
                      alt={flower.name}
                      width={44}
                      height={44}
                    />
                  ) : (
                    <span>Görsel yok</span>
                  )}
                </td>
                <td>
                  <strong>{flower.name}</strong>
                </td>
                <td>{flower.ownerCount} kişi</td>
                <td>
                  {flower.owners.length === 0 ? (
                    <span>Henüz kimsede yok</span>
                  ) : (
                    flower.owners.map((owner, idx) => (
                      <span key={owner.id}>
                        <button
                          type="button"
                          onClick={() => onSelectUser?.(owner.id)}
                        >
                          {owner.username}
                        </button>
                        {idx < flower.owners.length - 1 ? ", " : ""}
                      </span>
                    ))
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  );
}