import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { cityAt } from "@/lib/city/city-at";
import { SAMPLE_CITIES } from "@/lib/city/sample-cities";
import { CityScene, DISTRICT_SIZE } from "./city-scene";
import { drawnFloors } from "./building";

const now = new Date(2026, 5, 15, 12);
const show = (id: keyof typeof SAMPLE_CITIES) => {
  const city = cityAt(SAMPLE_CITIES[id].rows(now), now);
  const { container } = render(<CityScene city={city} />);
  return { city, drawn: container.querySelectorAll(".city-building").length };
};
const labels = () => screen.getAllByRole("img").map((el) => el.getAttribute("aria-label")!);

afterEach(cleanup);

describe("CityScene", () => {
  it("shows a new user's 4 buildings", () => {
    expect(show("new").drawn).toBe(4);
    expect(labels()).toEqual(["District 1: 4 buildings"]);
  });

  it("splits a big city into districts, newest first, and draws every building", () => {
    const { city, drawn } = show("year");
    const districts = Math.ceil(city.standing.length / DISTRICT_SIZE);
    expect(drawn).toBe(city.standing.length);
    expect(labels()).toHaveLength(districts);
    expect(labels()[0]).toMatch(new RegExp(`^District ${districts}:`));
    expect(labels().at(-1)).toBe("District 1: 100 buildings");
  });

  it("leaves lost buildings out and says how many", () => {
    const { city, drawn } = show("shrinking");
    expect(city.lost.length).toBeGreaterThan(0);
    expect(drawn).toBe(city.standing.length);
    expect(labels()[0]).toContain(`${city.lost.length} lost`);
  });

  it("turns the lights out before anything falls", () => {
    const { city, drawn } = show("dark");
    expect(city).toMatchObject({ dark: true, lost: [] });
    expect(drawn).toBe(city.standing.length);
    expect(labels()[0]).toContain("lights out");
  });

  it("limits how tall a building is drawn", () => {
    expect([1, 15, 16, 20, 500].map(drawnFloors)).toEqual([1, 15, 16, 17, 24]);
  });
});
