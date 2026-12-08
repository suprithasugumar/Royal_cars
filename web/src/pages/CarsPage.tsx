import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import {
  Button,
  Card,
  Input,
  ResponsiveDialog,
  Select,
  formatINR,
} from '@royal-cars/ui';
import { CarCard } from '../components/CarCard';
import { CarCardSkeleton } from '../components/Skeletons';
import { fetchBrands, fetchCars } from '../lib/api';
import { formatFuelLabel } from '../lib/formatters';
import { useDocumentMeta } from '../lib/seo';
import type { BoardType, FuelType, SortOption } from '../lib/types';

const PAGE_LIMIT = 6;
const SLIDER_MIN = 300000;
const SLIDER_MAX = 2000000;

const BUDGET_PRESETS = [
  { label: 'All Budgets', value: '' },
  { label: 'Under ₹6L', value: 'under-6l' },
  { label: '₹6L–₹10L', value: '6l-10l' },
  { label: 'Above ₹10L', value: 'above-10l' },
];

const FUEL_OPTIONS: { label: string; value: '' | FuelType }[] = [
  { label: 'All Fuel Types', value: '' },
  { label: 'Petrol', value: 'Petrol' },
  { label: 'Diesel', value: 'Diesel' },
  { label: 'CNG', value: 'CNG' },
  { label: 'Diesel + CNG', value: 'Diesel+CNG' },
  { label: 'Electric', value: 'Electric' },
];

const BOARD_OPTIONS: { label: string; value: '' | BoardType }[] = [
  { label: 'All Board Types', value: '' },
  { label: 'Own Board (White Plate)', value: 'OWN' },
  { label: 'T-Board (Yellow Plate)', value: 'T_BOARD' },
];

const SORT_OPTIONS: { label: string; value: SortOption }[] = [
  { label: 'Newest First', value: 'newest' },
  { label: 'Price: Low to High', value: 'price_asc' },
  { label: 'Price: High to Low', value: 'price_desc' },
  { label: 'Lowest Kilometers', value: 'km_asc' },
  { label: 'Newest Year', value: 'year_desc' },
];

function getBudgetKey(budgetMin?: number, budgetMax?: number): string {
  if (budgetMin === undefined && budgetMax === 600000) return 'under-6l';
  if (budgetMin === 600000 && budgetMax === 1000000) return '6l-10l';
  if (budgetMin === 1000000 && budgetMax === undefined) return 'above-10l';
  return '';
}

function getBudgetLabel(budgetMin?: number, budgetMax?: number): string {
  const key = getBudgetKey(budgetMin, budgetMax);
  if (key === 'under-6l') return 'Under ₹6L';
  if (key === '6l-10l') return '₹6L–₹10L';
  if (key === 'above-10l') return 'Above ₹10L';
  if (budgetMin === undefined && budgetMax !== undefined) {
    return `Up to ${formatINR(budgetMax)}`;
  }
  if (budgetMin !== undefined || budgetMax !== undefined) {
    return `${formatINR(budgetMin ?? 0)} – ${budgetMax ? formatINR(budgetMax) : 'Any'}`;
  }
  return '';
}

export const CarsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const brand = searchParams.get('brand') ?? '';
  const budgetMinParam = searchParams.get('budgetMin');
  const budgetMaxParam = searchParams.get('budgetMax');
  const budgetMin = budgetMinParam ? Number(budgetMinParam) : undefined;
  const budgetMax = budgetMaxParam ? Number(budgetMaxParam) : undefined;
  const fuel = (searchParams.get('fuel') as FuelType | null) ?? '';
  const boardType = (searchParams.get('boardType') as BoardType | null) ?? '';
  const search = searchParams.get('search') ?? '';
  const sort = (searchParams.get('sort') as SortOption | null) ?? 'newest';

  const [searchInput, setSearchInput] = React.useState(search);
  React.useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Draft state inside <1024px filter bottom-sheet / modal
  const [draftBrand, setDraftBrand] = React.useState(brand);
  const [draftBudget, setDraftBudget] = React.useState(
    getBudgetKey(budgetMin, budgetMax)
  );
  const [draftFuel, setDraftFuel] = React.useState<string>(fuel);
  const [draftBoard, setDraftBoard] = React.useState<string>(boardType);
  const [draftSort, setDraftSort] = React.useState<SortOption>(sort);

  const openFilterSheet = () => {
    setDraftBrand(brand);
    setDraftBudget(getBudgetKey(budgetMin, budgetMax));
    setDraftFuel(fuel);
    setDraftBoard(boardType);
    setDraftSort(sort);
    setSheetOpen(true);
  };

  const { data: brands = [] } = useQuery({
    queryKey: ['brands'],
    queryFn: fetchBrands,
    staleTime: 60 * 1000,
  });

  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: [
      'cars',
      {
        brand,
        budgetMin,
        budgetMax,
        fuel,
        boardType,
        search,
        sort,
      },
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchCars({
        brand: brand || undefined,
        budgetMin,
        budgetMax,
        fuel: (fuel || undefined) as FuelType | undefined,
        boardType: (boardType || undefined) as BoardType | undefined,
        search: search || undefined,
        sort,
        page: pageParam,
        limit: PAGE_LIMIT,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.page < lastPage.pagination.totalPages
        ? lastPage.pagination.page + 1
        : undefined,
  });

  const cars = React.useMemo(
    () => data?.pages.flatMap((p) => p.data) ?? [],
    [data]
  );
  const totalCount = data?.pages[0]?.pagination.total ?? 0;

  useDocumentMeta({
    title: 'Car Stock | Royal Cars Kolathur, Chennai',
    description:
      'Browse verified T-Board cabs and Own Board used cars in Kolathur, Chennai. Filter by brand, budget, fuel type, and board type.',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Royal Cars Verified Used Car Stock',
      description:
        'Browse verified T-Board cabs and Own Board used cars in Kolathur, Chennai.',
    },
  });

  const activeFilterCount =
    (brand ? 1 : 0) +
    (budgetMin !== undefined || budgetMax !== undefined ? 1 : 0) +
    (fuel ? 1 : 0) +
    (boardType ? 1 : 0) +
    (sort !== 'newest' ? 1 : 0);

  const updateParam = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    setSearchParams(next);
  };

  const applySheetFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (draftBrand) next.set('brand', draftBrand);
    if (draftBudget === 'under-6l') {
      next.set('budgetMax', '600000');
    } else if (draftBudget === '6l-10l') {
      next.set('budgetMin', '600000');
      next.set('budgetMax', '1000000');
    } else if (draftBudget === 'above-10l') {
      next.set('budgetMin', '1000000');
    }
    if (draftFuel) next.set('fuel', draftFuel);
    if (draftBoard) next.set('boardType', draftBoard);
    if (search) next.set('search', search);
    if (draftSort && draftSort !== 'newest') next.set('sort', draftSort);
    setSearchParams(next);
    setSheetOpen(false);
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
    setSheetOpen(false);
  };

  const clearParam = (keys: string[]) => {
    const next = new URLSearchParams(searchParams);
    keys.forEach((k) => next.delete(k));
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam({ search: searchInput.trim() || null });
  };

  const budgetLabel = getBudgetLabel(budgetMin, budgetMax);
  const sliderValue =
    budgetMax !== undefined
      ? Math.min(SLIDER_MAX, Math.max(SLIDER_MIN, budgetMax))
      : SLIDER_MAX;

  const brandSelectOptions = [
    { label: 'All Brands', value: '' },
    ...brands.map((b) => ({
      label: `${b.brand} (${b.count})`,
      value: b.brand,
    })),
  ];

  return (
    <div className="rc-container py-6 lg:py-8 flex flex-col gap-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-section-fluid font-extrabold text-on-surface">
            Car Stock
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant font-medium mt-0.5">
            {isLoading
              ? 'Loading verified vehicles...'
              : `Showing ${totalCount} verified ${totalCount === 1 ? 'vehicle' : 'vehicles'}`}
          </p>
        </div>

        {/* Mobile/Tablet Filters Trigger (<1024px) */}
        <Button
          variant="outline"
          size="sm"
          onClick={openFilterSheet}
          leftIcon={<SlidersHorizontal className="h-4 w-4" />}
          className="lg:hidden min-h-[44px] px-4 self-start sm:self-auto shrink-0"
        >
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="ml-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-pill bg-secondary-container px-1.5 font-display text-[11px] font-bold text-on-secondary-container tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </Button>
      </div>

      {/* Main Layout: Persistent Left Sidebar (lg+) + Card Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Persistent Desktop Filter Sidebar (>=1024px) */}
        <aside
          aria-label="Filter car stock"
          className="hidden lg:block lg:col-span-3 sticky top-24"
        >
          <Card padding="md" className="flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-outline-variant pb-2.5">
              <h2 className="font-display text-base font-extrabold text-on-surface">
                Filters
              </h2>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Reset
                </button>
              )}
            </div>

            <Select
              label="Brand"
              value={brand}
              onChange={(e) => updateParam({ brand: e.target.value || null })}
              options={brandSelectOptions}
            />

            {/* Budget Slider + Quick Presets */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-on-surface">Max Budget</span>
                <span className="font-display font-bold text-primary tabular-nums">
                  {sliderValue >= SLIDER_MAX
                    ? 'Any'
                    : `Up to ${formatINR(sliderValue)}`}
                </span>
              </div>
              <input
                type="range"
                aria-label="Maximum budget in INR"
                min={SLIDER_MIN}
                max={SLIDER_MAX}
                step={50000}
                value={sliderValue}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val >= SLIDER_MAX) {
                    updateParam({ budgetMin: null, budgetMax: null });
                  } else {
                    updateParam({ budgetMin: null, budgetMax: String(val) });
                  }
                }}
                className="w-full accent-[#002046] cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {BUDGET_PRESETS.filter((p) => p.value !== '').map((preset) => {
                  const active =
                    getBudgetKey(budgetMin, budgetMax) === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        if (active) {
                          updateParam({ budgetMin: null, budgetMax: null });
                        } else if (preset.value === 'under-6l') {
                          updateParam({ budgetMin: null, budgetMax: '600000' });
                        } else if (preset.value === '6l-10l') {
                          updateParam({
                            budgetMin: '600000',
                            budgetMax: '1000000',
                          });
                        } else {
                          updateParam({
                            budgetMin: '1000000',
                            budgetMax: null,
                          });
                        }
                      }}
                      className={`rounded-pill px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                        active
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container text-on-surface-variant border-outline-variant hover:text-on-surface'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Select
              label="Fuel Type"
              value={fuel}
              onChange={(e) => updateParam({ fuel: e.target.value || null })}
              options={FUEL_OPTIONS}
            />

            <Select
              label="Board Type"
              value={boardType}
              onChange={(e) =>
                updateParam({ boardType: e.target.value || null })
              }
              options={BOARD_OPTIONS}
            />

            <Select
              label="Sort By"
              value={sort}
              onChange={(e) =>
                updateParam({
                  sort: e.target.value === 'newest' ? null : e.target.value,
                })
              }
              options={SORT_OPTIONS}
            />
          </Card>
        </aside>

        {/* Right Content: Search + Active Chips + Card Grid */}
        <div className="lg:col-span-9 flex flex-col gap-4 min-w-0">
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="flex-1">
              <Input
                aria-label="Search vehicles by model, brand, or registration number"
                placeholder="Search Dzire, Innova, TN 05..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              className="min-h-[44px] px-5 shrink-0"
            >
              Search
            </Button>
          </form>

          {/* Active Filter Chips */}
          {(brand ||
            budgetLabel ||
            fuel ||
            boardType ||
            search ||
            sort !== 'newest') && (
            <div className="flex flex-wrap items-center gap-2">
              {brand && (
                <FilterChip
                  label={brand}
                  onRemove={() => clearParam(['brand'])}
                />
              )}
              {budgetLabel && (
                <FilterChip
                  label={budgetLabel}
                  onRemove={() => clearParam(['budgetMin', 'budgetMax'])}
                />
              )}
              {fuel && (
                <FilterChip
                  label={formatFuelLabel(fuel)}
                  onRemove={() => clearParam(['fuel'])}
                />
              )}
              {boardType && (
                <FilterChip
                  label={boardType === 'T_BOARD' ? 'T-Board' : 'Own Board'}
                  onRemove={() => clearParam(['boardType'])}
                />
              )}
              {search && (
                <FilterChip
                  label={`"${search}"`}
                  onRemove={() => {
                    setSearchInput('');
                    clearParam(['search']);
                  }}
                />
              )}
              {sort !== 'newest' && (
                <FilterChip
                  label={SORT_OPTIONS.find((s) => s.value === sort)?.label ?? sort}
                  onRemove={() => clearParam(['sort'])}
                />
              )}
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-semibold text-primary hover:underline px-1.5 py-2"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Results Grid */}
          <h2 className="sr-only">Verified Vehicles</h2>
          <div className="min-h-[70dvh]">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 lg:gap-5">
              <CarCardSkeleton />
              <CarCardSkeleton />
              <CarCardSkeleton />
              <CarCardSkeleton />
            </div>
          ) : isError ? (
            <Card
              padding="md"
              className="text-center flex flex-col gap-2 items-center"
            >
              <p className="font-display text-base font-bold text-error">
                Unable to load cars
              </p>
              <p className="text-xs text-on-surface-variant">
                Please make sure the Royal Cars API server is running and try
                again.
              </p>
            </Card>
          ) : cars.length === 0 ? (
            <Card
              padding="lg"
              className="text-center flex flex-col items-center gap-3 my-2"
            >
              <p className="font-display text-base font-bold text-on-surface">
                No matching vehicles found
              </p>
              <p className="text-xs text-on-surface-variant max-w-xs">
                Try widening your budget range or clearing a filter to see all
                verified Kolathur stock.
              </p>
              <Button variant="primary" onClick={resetAllFilters}>
                Clear All Filters
              </Button>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 lg:gap-5">
                {cars.map((car) => (
                  <CarCard key={car.id} car={car} />
                ))}
              </div>

              {hasNextPage && (
                <div className="pt-2 flex justify-center">
                  <Button
                    variant="outline"
                    size="lg"
                    loading={isFetchingNextPage}
                    onClick={() => fetchNextPage()}
                    className="w-full sm:w-auto sm:min-w-[260px]"
                  >
                    {isFetchingNextPage
                      ? 'Loading more cars...'
                      : `Load more vehicles (${cars.length} of ${totalCount})`}
                  </Button>
                </div>
              )}
            </>
          )}
          </div>
        </div>
      </div>

      {/* Bottom Sheet / Modal Filter Dialog (<1024px) */}
      <ResponsiveDialog
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Filter & Sort Stock"
        ariaLabel="Filter car stock"
      >
        <form onSubmit={applySheetFilters} className="flex flex-col gap-4">
          <Select
            label="Brand"
            value={draftBrand}
            onChange={(e) => setDraftBrand(e.target.value)}
            options={brandSelectOptions}
          />

          <Select
            label="Budget"
            value={draftBudget}
            onChange={(e) => setDraftBudget(e.target.value)}
            options={BUDGET_PRESETS}
          />

          <Select
            label="Fuel Type"
            value={draftFuel}
            onChange={(e) => setDraftFuel(e.target.value)}
            options={FUEL_OPTIONS}
          />

          <Select
            label="Board Type"
            value={draftBoard}
            onChange={(e) => setDraftBoard(e.target.value)}
            options={BOARD_OPTIONS}
          />

          <Select
            label="Sort By"
            value={draftSort}
            onChange={(e) => setDraftSort(e.target.value as SortOption)}
            options={SORT_OPTIONS}
          />

          <div className="grid grid-cols-2 gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={resetAllFilters}
            >
              Reset
            </Button>
            <Button type="submit" variant="primary" size="lg">
              Apply Filters
            </Button>
          </div>
        </form>
      </ResponsiveDialog>
    </div>
  );
};

const FilterChip: React.FC<{ label: string; onRemove: () => void }> = ({
  label,
  onRemove,
}) => (
  <button
    type="button"
    onClick={onRemove}
    className="inline-flex items-center gap-1 rounded-pill bg-own-board-bg text-own-board-fg px-3 py-1.5 text-xs font-semibold min-h-[36px] hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
  >
    <span>{label}</span>
    <X className="h-3.5 w-3.5" aria-hidden="true" />
  </button>
);
