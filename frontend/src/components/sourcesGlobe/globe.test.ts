import { describe, expect, it } from "vitest";
import footprints from "../../../public/map-sources/source-footprints.geojson?raw";
import data from "../../content/basemapSources.json";
import { REGION_TEXT, GLOBE_UI } from "./sourcesGlobeText";
import { drawOrder, featuresOfSource, isWorldwide, parseHash, showLandRaster, sourceIdsOf, unionBounds, type RegionCollection } from "./globeGeo";

const fc = JSON.parse(footprints) as RegionCollection;

describe("footprints file", () => {
  it("stays under 300 KB", () => expect(footprints.length).toBeLessThan(300_000));
  it("every region has names and description in four languages", () => {
    for (const f of fc.features) {
      const t = REGION_TEXT[f.properties.id];
      expect(t, f.properties.id).toBeTruthy();
      for (const l of ["en", "pl", "de", "fr"] as const) {
        expect(t.name[l]?.length, `${f.properties.id} name ${l}`).toBeGreaterThan(2);
        expect(t.desc[l]?.length, `${f.properties.id} desc ${l}`).toBeGreaterThan(10);
      }
    }
  });
  it("every UI string exists in four languages", () => {
    for (const [k, v] of Object.entries(GLOBE_UI)) for (const l of ["en", "pl", "de", "fr"] as const) expect(v[l], `${k} ${l}`).toBeTruthy();
  });
  it("every source id of a region exists in the sources data and the current release", () => {
    const cur = new Set((data as unknown as { releases: { sources: string[] }[] }).releases[0].sources);
    for (const id of sourceIdsOf(fc)) expect(cur.has(id), id).toBe(true);
  });
  it("NONNA is a real mask, not a box", () => {
    const n = fc.features.find((f) => f.properties.id === "nonna-depth")!;
    expect(n.properties.shape).toBe("mask");
    expect(n.properties.sources).toEqual(["nonna-100"]);
  });
});

describe("globe helpers", () => {
  it("draws big regions first", () => {
    const o = drawOrder(fc).map((f) => f.properties.id);
    expect(o[0]).toBe("gebco");
    expect(o.indexOf("norway-depth")).toBeGreaterThan(o.indexOf("arctic-depth"));
  });
  it("parses #src= as region id or source id", () => {
    expect(parseHash("#src=nonna-depth", fc)).toEqual(["nonna-depth"]);
    expect(parseHash("#src=nonna-100", fc)).toEqual(["nonna-depth"]);
    expect(parseHash("#src=emodnet-dtm-2024", fc).sort()).toEqual(["baltic-depth", "norway-depth"]);
    expect(parseHash("#src=nope", fc)).toEqual([]);
    expect(parseHash("", fc)).toEqual([]);
  });
  it("does not frame worldwide backgrounds", () => {
    const g = fc.features.find((f) => f.properties.id === "gebco")!;
    expect(isWorldwide(g)).toBe(true);
    expect(unionBounds([])).toBeNull();
  });
  it("unions bounds", () => {
    const f = fc.features.filter((x) => ["baltic-depth", "norway-depth"].includes(x.properties.id));
    expect(unionBounds(f)).toEqual([[3.4, 53], [30.5, 66]]);
  });
  it("hides the land raster only when depth alone is on", () => {
    expect(showLandRaster({ depth: true, land: false, imagery: false })).toBe(false);
    expect(showLandRaster({ depth: true, land: true, imagery: false })).toBe(true);
  });
  it("finds regions of a source", () => expect(featuresOfSource(fc, "kartverket-depth").sort()).toEqual(["arctic-depth", "norway-depth"]));
});
