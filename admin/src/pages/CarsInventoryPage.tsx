import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  ChipTabs,
  Input,
  ResponsiveDialog,
  Select,
  Toggle,
  cn,
  formatINR,
  formatKm,
  useToast,
} from '@royal-cars/ui';
import { useAuth } from '../components/AuthContext';
import {
  bulkDeleteCars,
  bulkUpdateCarStatus,
  deleteAdminCar,
  fetchAdminCars,
  resolveAssetUrl,
  toggleAdminCarStatus,
  updateAdminCar,
} from '../lib/api';
import type { Car, CarStatus } from '../lib/types';

function formatFuelLabel(fuel: string) {
  if (fuel === 'Diesel+CNG') return 'Diesel + CNG';
  if (fuel === 'Petrol+CNG') return 'Petrol + CNG';
  return fuel;
}

type StatusFilter = 'ALL' | 'AVAILABLE' | 'SOLD';

export const CarsInventoryPage: React.FC = () => {
  const { staff } = useAuth();
  const isManager = staff?.role === 'MANAGER';
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const statusFilter = (searchParams.get('status') as StatusFilter) || 'ALL';
  const fuelFilter = searchParams.get('fuel') ?? '';
  const searchQuery = searchParams.get('search') ?? '';
  const sort = searchParams.get('sort') ?? 'newest';
  const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);
  const limit = Math.max(5, Number(searchParams.get('limit') ?? 10) || 10);

  const [searchInput, setSearchInput] = React.useState(searchQuery);
  React.useEffect(() => {
    setSearchInput(searchQuery);
  }, [searchQuery]);

  // Debounced live search (300ms)
  React.useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === searchQuery) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (trimmed) next.set('search', trimmed);
      else next.delete('search');
      next.set('page', '1');
      setSearchParams(next);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, searchQuery, searchParams, setSearchParams]);

  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = React.useState<Car | null>(null);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = React.useState(false);

  const { data, isLoading } = useQuery({
    queryKey: [
      'admin-cars',
      { status: statusFilter, fuel: fuelFilter, search: searchQuery, sort, page, limit },
    ],
    queryFn: () =>
      fetchAdminCars({
        status: statusFilter,
        fuel: fuelFilter || undefined,
        search: searchQuery || undefined,
        sort,
        page,
        limit,
      }),
  });

  const cars = data?.data ?? [];
  const counts = data?.counts;
  const pagination = data?.pagination ?? { page: 1, limit, total: 0, totalPages: 1 };

  // Clear stale selection when list changes
  React.useEffect(() => {
    setSelectedIds(new Set());
  }, [statusFilter, searchQuery, sort, page, limit]);

  const invalidateInventory = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-cars'] });
    queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
  };

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: CarStatus }) =>
      toggleAdminCarStatus(id, status),
    onSuccess: (updated) => {
      invalidateInventory();
      pushToast({
        tone: 'success',
        title: `Marked ${updated.status === 'SOLD' ? 'Sold' : 'Available'}`,
        description: updated.title,
      });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Update failed', description: err.message });
    },
  });

  const featuredMutation = useMutation({
    mutationFn: ({ id, featured }: { id: string; featured: boolean }) =>
      updateAdminCar(id, { featured }),
    onSuccess: (updated) => {
      invalidateInventory();
      pushToast({
        tone: 'info',
        title: updated.featured ? 'Added to Featured' : 'Removed from Featured',
        description: updated.title,
      });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Update failed', description: err.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAdminCar(id),
    onSuccess: () => {
      setDeleteTarget(null);
      invalidateInventory();
      pushToast({ tone: 'success', title: 'Vehicle deleted' });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Delete failed', description: err.message });
    },
  });

  const bulkStatusMutation = useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: CarStatus }) =>
      bulkUpdateCarStatus(ids, status),
    onSuccess: (res, vars) => {
      setSelectedIds(new Set());
      invalidateInventory();
      pushToast({
        tone: 'success',
        title: `Updated ${res.count} vehicles to ${vars.status}`,
      });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Bulk update failed', description: err.message });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: (ids: string[]) => bulkDeleteCars(ids),
    onSuccess: (res) => {
      setBulkDeleteConfirmOpen(false);
      setSelectedIds(new Set());
      invalidateInventory();
      pushToast({ tone: 'success', title: `Deleted ${res.count} vehicles` });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Bulk delete failed', description: err.message });
    },
  });

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next);
  };

  const toggleSort = (ascKey: string, descKey: string) => {
    const nextSort = sort === ascKey ? descKey : ascKey;
    updateParams({ sort: nextSort, page: '1' });
  };

  const allOnPageSelected =
    cars.length > 0 && cars.every((c) => selectedIds.has(c.id));

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(cars.map((c) => c.id)));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedArray = Array.from(selectedIds);

  return (
    <div className="rc-container-admin py-6 flex flex-col gap-4">
      {/* Search + Status Filter Chips */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <ChipTabs<StatusFilter>
          value={statusFilter}
          onChange={(val) =>
            updateParams({ status: val === 'ALL' ? null : val, page: '1' })
          }
          items={[
            { value: 'ALL', label: 'All Stock', count: counts?.all },
            { value: 'AVAILABLE', label: 'Available', count: counts?.available },
            { value: 'SOLD', label: 'Sold', count: counts?.sold },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="w-40 shrink-0">
            <Select
              aria-label="Filter by fuel type"
              value={fuelFilter}
              onChange={(e) =>
                updateParams({ fuel: e.target.value || null, page: '1' })
              }
              options={[
                { value: '', label: 'All Fuels' },
                { value: 'Petrol', label: 'Petrol' },
                { value: 'Diesel', label: 'Diesel' },
                { value: 'CNG', label: 'CNG' },
                { value: 'Petrol+CNG', label: 'Petrol + CNG' },
                { value: 'Diesel+CNG', label: 'Diesel + CNG' },
                { value: 'Electric', label: 'Electric' },
              ]}
            />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParams({ search: searchInput.trim() || null, page: '1' });
            }}
            className="flex items-center gap-2 flex-1 md:min-w-[280px]"
          >
            <div className="flex-1">
              <Input
                aria-label="Filter cars by title, brand, or registration number"
                placeholder="Search model or reg no..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <Button type="submit" variant="primary" className="min-h-[44px] shrink-0">
              Search
            </Button>
          </form>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedArray.length > 0 && (
        <Card
          padding="sm"
          className="bg-own-board-bg border-primary/30 flex flex-wrap items-center justify-between gap-3"
        >
          <span className="font-display text-sm font-bold text-primary px-1">
            {selectedArray.length} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              loading={bulkStatusMutation.isPending}
              onClick={() =>
                bulkStatusMutation.mutate({ ids: selectedArray, status: 'SOLD' })
              }
            >
              Mark Sold
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={bulkStatusMutation.isPending}
              onClick={() =>
                bulkStatusMutation.mutate({
                  ids: selectedArray,
                  status: 'AVAILABLE',
                })
              }
            >
              Mark Available
            </Button>
            {isManager && (
              <Button
                variant="danger-soft"
                size="sm"
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => setBulkDeleteConfirmOpen(true)}
              >
                Delete Selected
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Loading / Empty */}
      {isLoading ? (
        <Card padding="lg" className="text-center text-sm text-on-surface-variant">
          Loading vehicles...
        </Card>
      ) : cars.length === 0 ? (
        <Card
          padding="lg"
          className="text-center flex flex-col items-center gap-3"
        >
          <p className="font-display text-base font-bold text-on-surface">
            No vehicles match this filter
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setSearchInput('');
                setSearchParams(new URLSearchParams());
              }}
            >
              Reset Filters
            </Button>
            <Link to="/cars/new">
              <Button variant="gold" leftIcon={<Plus className="h-4 w-4" />}>
                Add Car
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <>
          {/* Mobile (<768px) & Tablet (768-1023px) Card List / 2-Col Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:hidden gap-4">
            {cars.map((car) => {
              const isSold = car.status === 'SOLD';
              const isSelected = selectedIds.has(car.id);
              return (
                <Card key={car.id} padding="md" className="flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelectOne(car.id)}
                      aria-label={`Select ${car.title}`}
                      className="mt-1 h-5 w-5 rounded accent-[#002046] shrink-0"
                    />
                    <div className="w-24 aspect-[4/3] rounded-btn bg-surface-container overflow-hidden border border-outline-variant shrink-0">
                      {car.photos[0] ? (
                        <img
                          src={resolveAssetUrl(car.photos[0].url)}
                          alt={car.title}
                          loading="lazy"
                          className={cn(
                            'h-full w-full object-contain',
                            isSold && 'opacity-60 grayscale-[35%]'
                          )}
                        />
                      ) : null}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display text-sm font-bold text-on-surface line-clamp-2">
                          {car.title}
                        </p>
                      </div>
                      <p className="font-mono text-[11px] text-on-surface-variant mt-0.5">
                        {car.registrationNumber}
                      </p>
                      <p
                        className={cn(
                          'font-display text-base font-extrabold mt-1 tabular-nums',
                          isSold
                            ? 'line-through text-on-surface-variant'
                            : 'text-primary'
                        )}
                      >
                        {formatINR(car.price)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={isSold ? 'sold' : 'available'}>
                      {isSold ? 'Sold' : 'Available'}
                    </Badge>
                    <Badge variant="t-board">T-Board</Badge>
                    {car.featured && <Badge variant="featured">Featured</Badge>}
                    <span className="text-[11px] text-on-surface-variant ml-auto">
                      {car.year} &middot; {formatKm(car.kmDriven)} &middot;{' '}
                      {formatFuelLabel(car.fuelType)}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-outline-variant/60 flex items-center justify-between gap-2">
                    <Toggle
                      checked={isSold}
                      label="Mark Sold"
                      ariaLabel={`Mark ${car.title} as ${isSold ? 'available' : 'sold'}`}
                      onChange={(checked) =>
                        statusMutation.mutate({
                          id: car.id,
                          status: checked ? 'SOLD' : 'AVAILABLE',
                        })
                      }
                    />
                    <div className="flex items-center gap-1.5">
                      <Link to={`/cars/${car.id}/edit`}>
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                        >
                          Edit
                        </Button>
                      </Link>
                      {isManager && (
                        <Button
                          variant="danger-soft"
                          size="sm"
                          aria-label={`Delete ${car.title}`}
                          onClick={() => setDeleteTarget(car)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Data Table (>=1024px) */}
          <div className="hidden lg:block w-full overflow-x-auto rounded-card border border-outline-variant bg-surface-card shadow-card max-h-[70dvh]">
            <table className="w-full text-left border-collapse text-xs xl:text-sm">
              <thead className="sticky top-0 z-10 bg-surface-container border-b border-outline-variant text-xs font-semibold text-on-surface-variant">
                <tr>
                  <th className="px-2.5 py-3 w-9">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all vehicles on page"
                      className="h-4 w-4 rounded accent-[#002046] cursor-pointer"
                    />
                  </th>
                  <th className="px-2 py-3">Photo</th>
                  <th className="px-2 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('title_asc', 'title_desc')}
                      className="inline-flex items-center gap-1 hover:text-on-surface font-semibold"
                    >
                      <span>Car</span>
                      <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-2 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('year_desc', 'year_asc')}
                      className="inline-flex items-center gap-1 hover:text-on-surface font-semibold"
                    >
                      <span>Year</span>
                      <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-2 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('price_asc', 'price_desc')}
                      className="inline-flex items-center gap-1 hover:text-on-surface font-semibold"
                    >
                      <span>Price</span>
                      <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-2 py-3">
                    <button
                      type="button"
                      onClick={() => toggleSort('km_asc', 'km_desc')}
                      className="inline-flex items-center gap-1 hover:text-on-surface font-semibold"
                    >
                      <span>Km</span>
                      <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="px-2 py-3">Fuel</th>
                  <th className="px-2 py-3">Status</th>
                  <th className="px-2 py-3 text-center">Featured</th>
                  <th className="px-2 py-3">Mark Sold</th>
                  <th className="px-2.5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60">
                {cars.map((car) => {
                  const isSold = car.status === 'SOLD';
                  const isSelected = selectedIds.has(car.id);
                  return (
                    <tr
                      key={car.id}
                      className={cn(
                        'transition-colors hover:bg-surface-container/45',
                        isSelected && 'bg-own-board-bg/40'
                      )}
                    >
                      <td className="px-2.5 py-2.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(car.id)}
                          aria-label={`Select ${car.title}`}
                          className="h-4 w-4 rounded accent-[#002046] cursor-pointer"
                        />
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="w-14 aspect-[4/3] rounded-btn bg-surface-container overflow-hidden border border-outline-variant">
                          {car.photos[0] ? (
                            <img
                              src={resolveAssetUrl(car.photos[0].url)}
                              alt={car.title}
                              loading="lazy"
                              className={cn(
                                'h-full w-full object-contain',
                                isSold && 'opacity-60 grayscale-[35%]'
                              )}
                            />
                          ) : null}
                        </div>
                      </td>
                      <td className="px-2 py-2.5 max-w-[180px]">
                        <Link
                          to={`/cars/${car.id}/edit`}
                          className="font-display font-bold text-on-surface hover:text-primary line-clamp-1"
                        >
                          {car.title}
                        </Link>
                        <span className="font-mono text-[11px] text-on-surface-variant">
                          {car.registrationNumber}
                        </span>
                      </td>
                      <td className="px-2 py-2.5 tabular-nums">{car.year}</td>
                      <td className="px-2 py-2.5 font-display font-bold tabular-nums whitespace-nowrap">
                        <span className={isSold ? 'line-through text-on-surface-variant' : 'text-primary'}>
                          {formatINR(car.price)}
                        </span>
                      </td>
                      <td className="px-2 py-2.5 tabular-nums whitespace-nowrap">
                        {formatKm(car.kmDriven)}
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap">
                        {formatFuelLabel(car.fuelType)}
                      </td>
                      <td className="px-2 py-2.5">
                        <Badge variant={isSold ? 'sold' : 'available'}>
                          {isSold ? 'Sold' : 'Available'}
                        </Badge>
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            featuredMutation.mutate({
                              id: car.id,
                              featured: !car.featured,
                            })
                          }
                          title={
                            car.featured
                              ? 'Remove from Featured'
                              : 'Mark as Featured'
                          }
                          aria-label={`Toggle featured for ${car.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-btn hover:bg-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
                        >
                          <Star
                            className={cn(
                              'h-4 w-4',
                              car.featured
                                ? 'fill-[#FFC83F] text-[#D4A017]'
                                : 'text-outline'
                            )}
                            aria-hidden="true"
                          />
                        </button>
                      </td>
                      <td className="px-2 py-2.5">
                        <Toggle
                          checked={isSold}
                          ariaLabel={`Mark ${car.title} as ${isSold ? 'available' : 'sold'}`}
                          onChange={(checked) =>
                            statusMutation.mutate({
                              id: car.id,
                              status: checked ? 'SOLD' : 'AVAILABLE',
                            })
                          }
                        />
                      </td>
                      <td className="px-2.5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link to={`/cars/${car.id}/edit`}>
                            <Button
                              variant="outline"
                              size="sm"
                              leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                            >
                              Edit
                            </Button>
                          </Link>
                          {isManager && (
                            <Button
                              variant="danger-soft"
                              size="sm"
                              aria-label={`Delete ${car.title}`}
                              onClick={() => setDeleteTarget(car)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination & Page-Size Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3 text-xs text-on-surface-variant">
              <span>
                Showing {(pagination.page - 1) * pagination.limit + 1}–
                {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                {pagination.total} vehicles
              </span>
              <div className="w-28">
                <Select
                  aria-label="Rows per page"
                  value={String(limit)}
                  onChange={(e) =>
                    updateParams({ limit: e.target.value, page: '1' })
                  }
                  options={[
                    { label: '10 / page', value: '10' },
                    { label: '20 / page', value: '20' },
                    { label: '50 / page', value: '50' },
                  ]}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                leftIcon={<ChevronLeft className="h-4 w-4" />}
                onClick={() =>
                  updateParams({ page: String(Math.max(1, pagination.page - 1)) })
                }
              >
                Prev
              </Button>
              <span className="text-xs font-semibold px-2 tabular-nums">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                rightIcon={<ChevronRight className="h-4 w-4" />}
                onClick={() =>
                  updateParams({
                    page: String(
                      Math.min(pagination.totalPages, pagination.page + 1)
                    ),
                  })
                }
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Single Car Delete Confirmation */}
      <ResponsiveDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Vehicle"
      >
        <p className="text-sm text-on-surface-variant mb-5">
          Are you sure you want to permanently remove{' '}
          <strong className="text-on-surface">{deleteTarget?.title}</strong> (
          <span className="font-mono">{deleteTarget?.registrationNumber}</span>
          )? Uploaded photos will also be removed.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="danger-soft"
            loading={deleteMutation.isPending}
            onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
          >
            Delete Vehicle
          </Button>
        </div>
      </ResponsiveDialog>

      {/* Bulk Delete Confirmation */}
      <ResponsiveDialog
        open={bulkDeleteConfirmOpen}
        onClose={() => setBulkDeleteConfirmOpen(false)}
        title={`Delete ${selectedArray.length} Selected Vehicles`}
      >
        <p className="text-sm text-on-surface-variant mb-5">
          This will permanently delete {selectedArray.length} vehicles and their
          uploaded photos. This action cannot be undone.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="outline"
            onClick={() => setBulkDeleteConfirmOpen(false)}
          >
            Cancel
          </Button>
          <Button
            variant="danger-soft"
            loading={bulkDeleteMutation.isPending}
            onClick={() => bulkDeleteMutation.mutate(selectedArray)}
          >
            Confirm Delete
          </Button>
        </div>
      </ResponsiveDialog>
    </div>
  );
};
