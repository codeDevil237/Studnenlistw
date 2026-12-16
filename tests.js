const L = require("./logic.js");
const assert = require("assert");
const e = (id,name,date,start,end)=>({id,name,date,start,end});

// Echte Kollision
assert(L.overlaps(e(1,"A","2026-12-03","14:30","18:00"), e(2,"B","2026-12-03","15:00","18:00")));
// Ablösung zur gleichen Uhrzeit = keine Kollision
assert(!L.overlaps(e(1,"A","2026-12-03","02:00","07:00"), e(2,"B","2026-12-03","07:00","14:30")));
// Nachtschicht Dauer + Kollision am Folgetag früh
const night = e(1,"A","2026-12-03","22:00","06:00");
assert.strictEqual(L.interval(night).durationMin, 480);
assert(L.interval(night).overnight);
assert(L.overlaps(night, e(2,"B","2026-12-04","05:00","07:00")));
assert(!L.overlaps(night, e(2,"B","2026-12-04","06:00","14:30")));
// Lange Schicht 22:00–13:30 = 15,5 Std.
assert.strictEqual(L.interval(e(1,"A","2026-12-03","22:00","13:30")).durationMin, 930);
// conflictIds markiert beide, nicht den unbeteiligten
const ids = L.conflictIds([e("a","A","2026-12-03","14:30","18:00"),e("b","B","2026-12-03","15:00","18:00"),e("c","C","2026-12-03","22:00","06:00")]);
assert(ids.has("a") && ids.has("b") && !ids.has("c"));
// Farbe stabil pro Name
assert.strictEqual(L.colorFor("Alex"), L.colorFor(" alex "));
// Monatsbereich inkl. Puffer und Jahreswechsel
const r = L.monthRange("2026-12");
assert.strictEqual(r.start,"2026-12-01"); assert.strictEqual(r.end,"2027-01-01");
assert.strictEqual(r.loadStart,"2026-11-29");
console.log("Alle Tests bestanden ✔");
