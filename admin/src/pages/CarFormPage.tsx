import React from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowRight,
  GripVertical,
  ImagePlus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Input,
  ResponsiveDialog,
  Select,
  Textarea,
  Toggle,
  cn,
  formatINR,
  formatKm,
  useToast,
} from '@royal-cars/ui';
import {
  createAdminCar,
  deleteCarPhoto,
  deleteModelGlb,
  deleteSpinFrames,
  fetchAdminCarById,
  reorderCarPhotos,
  reorderSpinFrames,
  resolveAssetUrl,
  updateAdminCar,
  uploadCarPhotos,
  uploadModelGlb,
  uploadSpinFrames,
  uploadSpinVideo,
} from '../lib/api';
import {
  Spin360UploadCard,
  type PendingSpinFrame,
} from '../components/Spin360UploadCard';
import type { CarPhoto, CarSpinFrame } from '../lib/types';

const carFormSchema = z.object({
  title: z.string().trim().min(3, 'Title is required').max(160),
  brand: z.string().trim().min(2, 'Brand is required').max(60),
  model: z.string().trim().min(1, 'Model is required').max(80),
  year: z.coerce
    .number({ invalid_type_error: 'Enter valid year' })
    .int()
    .min(1995)
    .max(new Date().getFullYear() + 1),
  price: z.coerce
    .number({ invalid_type_error: 'Enter price in INR' })
    .int()
    .positive('Price must be greater than 0'),
  kmDriven: z.coerce
    .number({ invalid_type_error: 'Enter kilometers driven' })
    .int()
    .min(0)
    .max(2000000),
  fuelType: z.enum(['Petrol', 'Diesel', 'CNG', 'Diesel+CNG', 'Petrol+CNG', 'Electric']),
  transmission: z.enum(['Manual', 'Automatic']),
  boardType: z.literal('T_BOARD'),
  owners: z.enum(['1st', '2nd', '3rd']),
  registrationNumber: z.string().trim().min(4, 'Registration no. required').max(20),
  fcValidTill: z.string().trim().min(1, 'FC validity date is required'),
  permitValidTill: z.string().trim().min(1, 'Permit validity date is required'),
  insuranceValidTill: z.string().optional(),
  insuranceType: z.string().trim().max(60).optional(),
  description: z.string().trim().max(3000),
  featured: z.boolean(),
  status: z.enum(['AVAILABLE', 'SOLD']),
});

type CarFormValues = z.infer<typeof carFormSchema>;

function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

interface PendingPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

export const CarFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [photos, setPhotos] = React.useState<CarPhoto[]>([]);
  const [pendingPhotos, setPendingPhotos] = React.useState<PendingPhoto[]>([]);
  const [spinFrames, setSpinFrames] = React.useState<CarSpinFrame[]>([]);
  const [pendingSpinFrames, setPendingSpinFrames] = React.useState<PendingSpinFrame[]>([]);
  const [pendingSpinVideo, setPendingSpinVideo] = React.useState<File | null>(null);
  const [pendingGlbModel, setPendingGlbModel] = React.useState<File | null>(null);
  const [modelGlbUrl, setModelGlbUrl] = React.useState<string | null>(null);
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);

  const { data: existingCar, isLoading: loadingCar } = useQuery({
    queryKey: ['admin-car', id],
    queryFn: () => fetchAdminCarById(id!),
    enabled: isEdit,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<CarFormValues>({
    resolver: zodResolver(carFormSchema),
    defaultValues: {
      title: '',
      brand: '',
      model: '',
      year: new Date().getFullYear() - 2,
      price: 585000,
      kmDriven: 40000,
      fuelType: 'CNG',
      transmission: 'Manual',
      boardType: 'T_BOARD',
      owners: '1st',
      registrationNumber: '',
      fcValidTill: '',
      permitValidTill: '',
      insuranceValidTill: '',
      insuranceType: 'Comprehensive',
      description: '',
      featured: false,
      status: 'AVAILABLE',
    },
  });

  React.useEffect(() => {
    if (!existingCar) return;
    reset({
      title: existingCar.title,
      brand: existingCar.brand,
      model: existingCar.model,
      year: existingCar.year,
      price: existingCar.price,
      kmDriven: existingCar.kmDriven,
      fuelType: existingCar.fuelType,
      transmission: existingCar.transmission,
      boardType: 'T_BOARD',
      owners: existingCar.owners,
      registrationNumber: existingCar.registrationNumber,
      fcValidTill: toDateInputValue(existingCar.fcValidTill),
      permitValidTill: toDateInputValue(existingCar.permitValidTill),
      insuranceValidTill: toDateInputValue(existingCar.insuranceValidTill),
      insuranceType: existingCar.insuranceType ?? '',
      description: existingCar.description ?? '',
      featured: existingCar.featured,
      status: existingCar.status,
    });
    setPhotos(existingCar.photos ?? []);
    setSpinFrames(existingCar.spinFrames ?? []);
    setModelGlbUrl(existingCar.modelGlbUrl ?? null);
  }, [existingCar, reset]);

  // Clean up pending object URLs on unmount
  React.useEffect(() => {
    return () => {
      pendingPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [pendingPhotos]);

  const watched = watch();
  const savedBypassRef = React.useRef(false);
  const hasUnsavedChanges =
    isDirty ||
    pendingPhotos.length > 0 ||
    pendingSpinFrames.length > 0 ||
    pendingSpinVideo !== null ||
    pendingGlbModel !== null;

  React.useEffect(() => {
    savedBypassRef.current = false;
  }, [id]);

  React.useEffect(() => {
    if (!hasUnsavedChanges) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedChanges]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !savedBypassRef.current &&
      hasUnsavedChanges &&
      currentLocation.pathname !== nextLocation.pathname
  );

  const uploadMutation = useMutation({
    mutationFn: (files: File[]) => uploadCarPhotos(id!, files),
    onSuccess: (created) => {
      setPhotos((prev) => [...prev, ...created]);
      queryClient.invalidateQueries({ queryKey: ['admin-car', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-cars'] });
      pushToast({
        tone: 'success',
        title: `Uploaded ${created.length} ${created.length === 1 ? 'photo' : 'photos'}`,
      });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Upload failed', description: err.message });
    },
  });

  const deletePhotoMutation = useMutation({
    mutationFn: (photoId: string) => deleteCarPhoto(id!, photoId),
    onSuccess: (_res, photoId) => {
      setPhotos((prev) => prev.filter((p) => p.id !== photoId));
      queryClient.invalidateQueries({ queryKey: ['admin-car', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-cars'] });
      pushToast({ tone: 'info', title: 'Photo removed' });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Delete failed', description: err.message });
    },
  });

  const reorderMutation = useMutation({
    mutationFn: (photoIds: string[]) => reorderCarPhotos(id!, photoIds),
    onSuccess: (updated) => {
      setPhotos(updated);
      queryClient.invalidateQueries({ queryKey: ['admin-car', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-cars'] });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Reorder failed', description: err.message });
    },
  });

  const spinUploadMutation = useMutation({
    mutationFn: ({ files, mode }: { files: File[]; mode: 'replace' | 'append' }) =>
      uploadSpinFrames(id!, files, mode),
    onSuccess: (frames) => {
      setSpinFrames(frames);
      queryClient.invalidateQueries({ queryKey: ['admin-car', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-cars'] });
      pushToast({ tone: 'success', title: `360° frames updated (${frames.length})` });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: '360° upload failed', description: err.message });
    },
  });

  const spinReorderMutation = useMutation({
    mutationFn: (frameIds: string[]) => reorderSpinFrames(id!, frameIds),
    onSuccess: (frames) => {
      setSpinFrames(frames);
      queryClient.invalidateQueries({ queryKey: ['admin-car', id] });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: '360° reorder failed', description: err.message });
    },
  });

  const spinDeleteMutation = useMutation({
    mutationFn: () => deleteSpinFrames(id!),
    onSuccess: () => {
      setSpinFrames([]);
      queryClient.invalidateQueries({ queryKey: ['admin-car', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-cars'] });
      pushToast({ tone: 'info', title: 'Cleared 360° walkaround frames' });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Clear failed', description: err.message });
    },
  });

  const spinVideoMutation = useMutation({
    mutationFn: (file: File) => uploadSpinVideo(id!, file),
    onSuccess: (frames) => {
      setSpinFrames(frames);
      queryClient.invalidateQueries({ queryKey: ['admin-car', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-cars'] });
      pushToast({ tone: 'success', title: `Extracted ${frames.length} frames from video` });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Video processing failed', description: err.message });
    },
  });

  const modelUploadMutation = useMutation({
    mutationFn: (file: File) => uploadModelGlb(id!, file),
    onSuccess: (res) => {
      setModelGlbUrl(res.modelGlbUrl);
      queryClient.invalidateQueries({ queryKey: ['admin-car', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-cars'] });
      pushToast({ tone: 'success', title: '3D GLB model uploaded' });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: '3D model upload failed', description: err.message });
    },
  });

  const modelDeleteMutation = useMutation({
    mutationFn: () => deleteModelGlb(id!),
    onSuccess: () => {
      setModelGlbUrl(null);
      queryClient.invalidateQueries({ queryKey: ['admin-car', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-cars'] });
      pushToast({ tone: 'info', title: '3D model removed' });
    },
    onError: (err: Error) => {
      pushToast({ tone: 'error', title: 'Remove model failed', description: err.message });
    },
  });

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (fileList.length === 0) return;

    const currentCount = isEdit ? photos.length : pendingPhotos.length;
    if (currentCount + fileList.length > 30) {
      pushToast({
        tone: 'error',
        title: 'Photo limit exceeded',
        description: 'Maximum 30 photos allowed per vehicle.',
      });
      return;
    }

    if (isEdit && id) {
      uploadMutation.mutate(fileList);
    } else {
      const added = fileList.map((file) => ({
        id: `pending-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      }));
      setPendingPhotos((prev) => [...prev, ...added]);
    }
  };

  const movePhoto = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0) return;
    if (isEdit) {
      if (toIdx >= photos.length) return;
      const next = [...photos];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      setPhotos(next);
      reorderMutation.mutate(next.map((p) => p.id));
    } else {
      if (toIdx >= pendingPhotos.length) return;
      const next = [...pendingPhotos];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      setPendingPhotos(next);
    }
  };

  const onSubmit = async (values: CarFormValues) => {
    const payload = {
      title: values.title,
      brand: values.brand,
      model: values.model,
      year: values.year,
      price: values.price,
      kmDriven: values.kmDriven,
      fuelType: values.fuelType,
      transmission: values.transmission,
      boardType: 'T_BOARD' as const,
      owners: values.owners,
      registrationNumber: values.registrationNumber.toUpperCase(),
      fcValidTill: values.fcValidTill,
      permitValidTill: values.permitValidTill,
      insuranceValidTill: values.insuranceValidTill || null,
      insuranceType: values.insuranceType || null,
      description: values.description || '',
      featured: values.featured,
      status: values.status,
    };

    try {
      if (isEdit && id) {
        await updateAdminCar(id, payload);
        queryClient.invalidateQueries({ queryKey: ['admin-cars'] });
        queryClient.invalidateQueries({ queryKey: ['admin-car', id] });
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] });
        pushToast({ tone: 'success', title: 'Vehicle updated!' });
        savedBypassRef.current = true;
        navigate('/cars');
      } else {
        const created = await createAdminCar(payload);
        queryClient.invalidateQueries({ queryKey: ['admin-cars'] });
        queryClient.invalidateQueries({ queryKey: ['admin-stats'] });

        const mediaSteps: Array<{ label: string; run: () => Promise<unknown> }> = [];
        if (pendingPhotos.length > 0) {
          mediaSteps.push({
            label: 'photos',
            run: async () => {
              const uploaded = await uploadCarPhotos(
                created.id,
                pendingPhotos.map((p) => p.file)
              );
              setPendingPhotos([]);
              return uploaded;
            },
          });
        }
        if (pendingSpinVideo) {
          mediaSteps.push({
            label: '360° walkaround video',
            run: async () => {
              const frames = await uploadSpinVideo(created.id, pendingSpinVideo);
              setPendingSpinVideo(null);
              return frames;
            },
          });
        } else if (pendingSpinFrames.length > 0) {
          mediaSteps.push({
            label: '360° walkaround frames',
            run: async () => {
              const frames = await uploadSpinFrames(
                created.id,
                pendingSpinFrames.map((f) => f.file),
                'replace'
              );
              setPendingSpinFrames([]);
              return frames;
            },
          });
        }
        if (pendingGlbModel) {
          mediaSteps.push({
            label: '3D GLB model',
            run: async () => {
              const model = await uploadModelGlb(created.id, pendingGlbModel);
              setPendingGlbModel(null);
              return model;
            },
          });
        }

        const failedLabels: string[] = [];
        let firstErrorMessage = '';
        for (const step of mediaSteps) {
          try {
            await step.run();
          } catch (mediaErr) {
            failedLabels.push(step.label);
            if (!firstErrorMessage) {
              firstErrorMessage = (mediaErr as Error).message;
            }
          }
        }

        if (failedLabels.length > 0) {
          // Vehicle already exists in DB; move to its edit page so retries never create a duplicate car
          setPendingPhotos([]);
          setPendingSpinFrames([]);
          setPendingSpinVideo(null);
          setPendingGlbModel(null);
          queryClient.invalidateQueries({ queryKey: ['admin-car', created.id] });
          pushToast({
            tone: 'warning',
            title: 'Vehicle saved, but some media uploads failed',
            description: `Could not upload ${failedLabels.join(', ')} (${firstErrorMessage}). Already uploaded files were preserved — re-upload remaining media here.`,
          });
          savedBypassRef.current = true;
          navigate(`/cars/${created.id}/edit`, { replace: true });
          return;
        }

        pushToast({ tone: 'success', title: 'Vehicle added to inventory!' });
        savedBypassRef.current = true;
        navigate('/cars');
      }
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Save failed',
        description: (err as Error).message,
      });
    }
  };

  if (isEdit && loadingCar) {
    return (
      <div className="rc-container-admin py-8 text-sm text-on-surface-variant">
        Loading vehicle details...
      </div>
    );
  }

  const displayedPhotos = isEdit
    ? photos.map((p) => ({ id: p.id, url: resolveAssetUrl(p.url), isPending: false }))
    : pendingPhotos.map((p) => ({ id: p.id, url: p.previewUrl, isPending: true }));

  const previewCover = displayedPhotos[0]?.url;
  const previewIsSold = watched.status === 'SOLD';
  const previewFuel =
    watched.fuelType === 'Diesel+CNG'
      ? 'Diesel + CNG'
      : watched.fuelType === 'Petrol+CNG'
        ? 'Petrol + CNG'
        : watched.fuelType;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col">
      <div className="rc-container-admin py-6 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            to="/cars"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface hover:text-primary min-h-[44px]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Cars Inventory</span>
          </Link>

          <div className="hidden lg:flex items-center gap-2.5">
            <Link to="/cars">
              <Button variant="outline">Cancel</Button>
            </Link>
            <Button
              type="submit"
              variant="primary"
              loading={isSubmitting}
              leftIcon={<Save className="h-4 w-4" />}
            >
              {isEdit ? 'Save Changes' : 'Save Vehicle'}
            </Button>
          </div>
        </div>

        {/* Two-column desktop layout (60% Left / 40% Right sticky) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (~60%) */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* Vehicle Details */}
            <Card padding="md" className="flex flex-col gap-4">
              <h2 className="font-display text-base font-extrabold text-on-surface border-b border-outline-variant pb-2">
                Vehicle Details
              </h2>

              <Input
                label="Listing Title"
                placeholder="e.g. 2021 Maruti Dzire Tour S"
                error={errors.title?.message}
                {...register('title')}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="Brand"
                  placeholder="Maruti Suzuki"
                  error={errors.brand?.message}
                  {...register('brand')}
                />
                <Input
                  label="Model"
                  placeholder="Dzire Tour S"
                  error={errors.model?.message}
                  {...register('model')}
                />
                <Input
                  label="Year"
                  type="number"
                  inputMode="numeric"
                  error={errors.year?.message}
                  {...register('year')}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label={`Price (INR) — ${formatINR(Number(watched.price) || 0)}`}
                  type="number"
                  inputMode="numeric"
                  error={errors.price?.message}
                  {...register('price')}
                />
                <Input
                  label="Registration Number"
                  mono
                  placeholder="TN 05 CD 4821"
                  error={errors.registrationNumber?.message}
                  {...register('registrationNumber')}
                />
              </div>

              <Textarea
                label="Inspection & Description"
                rows={4}
                placeholder="Highlight single-owner service records, FC/permit readiness, tyres, AC, etc."
                error={errors.description?.message}
                {...register('description')}
              />
            </Card>

            {/* Specifications & History */}
            <Card padding="md" className="flex flex-col gap-4">
              <h2 className="font-display text-base font-extrabold text-on-surface border-b border-outline-variant pb-2">
                Specifications &amp; History
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Kilometers Driven"
                  type="number"
                  inputMode="numeric"
                  error={errors.kmDriven?.message}
                  {...register('kmDriven')}
                />
                <Select
                  label="Ownership"
                  options={[
                    { label: '1st Owner', value: '1st' },
                    { label: '2nd Owner', value: '2nd' },
                    { label: '3rd Owner', value: '3rd' },
                  ]}
                  error={errors.owners?.message}
                  {...register('owners')}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Select
                  label="Fuel Type"
                  options={[
                    { label: 'Petrol', value: 'Petrol' },
                    { label: 'Diesel', value: 'Diesel' },
                    { label: 'CNG', value: 'CNG' },
                    { label: 'Diesel + CNG', value: 'Diesel+CNG' },
                    { label: 'Petrol + CNG', value: 'Petrol+CNG' },
                    { label: 'Electric', value: 'Electric' },
                  ]}
                  error={errors.fuelType?.message}
                  {...register('fuelType')}
                />
                <Select
                  label="Transmission"
                  options={[
                    { label: 'Manual', value: 'Manual' },
                    { label: 'Automatic', value: 'Automatic' },
                  ]}
                  error={errors.transmission?.message}
                  {...register('transmission')}
                />
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-on-surface">
                    Board Type
                  </span>
                  <div className="h-11 rounded-input border border-outline-variant bg-surface-container px-3 flex items-center text-sm font-semibold text-on-surface">
                    T-Board (Fixed)
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="FC Valid Till *"
                  type="date"
                  required
                  error={errors.fcValidTill?.message}
                  {...register('fcValidTill')}
                />
                <Input
                  label="Permit Valid Till *"
                  type="date"
                  required
                  error={errors.permitValidTill?.message}
                  {...register('permitValidTill')}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Insurance Type"
                  placeholder="Comprehensive / Zero Dep / Third Party"
                  {...register('insuranceType')}
                />
                <Input
                  label="Insurance Valid Till"
                  type="date"
                  {...register('insuranceValidTill')}
                />
              </div>
            </Card>
          </div>

          {/* Right Column (~40%, sticky on lg+) */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 flex flex-col gap-6">
            {/* Car Photos Card */}
            <Card padding="md" className="flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-outline-variant pb-2">
                <div>
                  <h2 className="font-display text-base font-extrabold text-on-surface">
                    Car Photos ({displayedPhotos.length}/30)
                  </h2>
                  <p className="text-[11px] text-on-surface-variant">
                    Drag or use arrows to reorder. First photo is the cover.
                  </p>
                </div>
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleFilesSelected}
                    className="sr-only"
                  />
                  <span className="inline-flex items-center gap-1.5 rounded-btn bg-own-board-bg text-primary px-3 py-2 text-xs font-semibold hover:brightness-95 min-h-[40px]">
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>{uploadMutation.isPending ? 'Uploading...' : 'Add Photos'}</span>
                  </span>
                </label>
              </div>

              {displayedPhotos.length === 0 ? (
                <div className="rounded-card border border-dashed border-outline-variant bg-surface-container/60 p-6 text-center text-xs text-on-surface-variant">
                  No photos uploaded yet. Add up to 30 images.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {displayedPhotos.map((photo, idx) => (
                    <div
                      key={photo.id}
                      draggable
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragIndex !== null) {
                          movePhoto(dragIndex, idx);
                          setDragIndex(null);
                        }
                      }}
                      className={cn(
                        'relative rounded-btn border border-outline-variant bg-surface-container overflow-hidden group',
                        dragIndex === idx && 'opacity-50 ring-2 ring-primary'
                      )}
                    >
                      <div className="aspect-[4/3] w-full bg-surface-container">
                        <img
                          src={photo.url}
                          alt={`Car photo ${idx + 1}`}
                          className="h-full w-full object-contain"
                        />
                      </div>

                      {idx === 0 && (
                        <span className="absolute top-1.5 left-1.5 rounded-pill bg-[#002046] px-2 py-0.5 text-[10px] font-bold text-[#FFC83F]">
                          Cover
                        </span>
                      )}

                      <span
                        title="Drag to reorder"
                        className="hidden lg:inline-flex absolute top-1.5 right-1.5 h-6 w-6 items-center justify-center rounded bg-black/55 text-white cursor-grab"
                      >
                        <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>

                      <div className="flex items-center justify-between bg-surface-card/95 border-t border-outline-variant px-1.5 py-1">
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={`Move photo ${idx + 1} left`}
                            onClick={() => movePhoto(idx, idx - 1)}
                            className="p-1 rounded hover:bg-surface-container disabled:opacity-30"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === displayedPhotos.length - 1}
                            aria-label={`Move photo ${idx + 1} right`}
                            onClick={() => movePhoto(idx, idx + 1)}
                            className="p-1 rounded hover:bg-surface-container disabled:opacity-30"
                          >
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <button
                          type="button"
                          aria-label={`Delete photo ${idx + 1}`}
                          onClick={() => {
                            if (photo.isPending) {
                              setPendingPhotos((prev) =>
                                prev.filter((p) => p.id !== photo.id)
                              );
                            } else {
                              deletePhotoMutation.mutate(photo.id);
                            }
                          }}
                          className="p-1 rounded text-error hover:bg-error-container"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* 360° Walkaround & 3D Model Card */}
            <Spin360UploadCard
              isEdit={isEdit}
              spinFrames={spinFrames}
              pendingFrames={pendingSpinFrames}
              modelGlbUrl={modelGlbUrl}
              pendingVideo={pendingSpinVideo}
              pendingGlb={pendingGlbModel}
              uploadingFrames={spinUploadMutation.isPending}
              uploadingVideo={spinVideoMutation.isPending}
              uploadingModel={modelUploadMutation.isPending}
              onUploadFrames={(files, mode) => {
                if (isEdit) {
                  spinUploadMutation.mutate({ files, mode });
                } else {
                  const sorted = [...files].sort((a, b) =>
                    a.name.localeCompare(b.name, undefined, { numeric: true })
                  );
                  const mapped: PendingSpinFrame[] = sorted.map((file, i) => ({
                    id: `pending-spin-${Date.now()}-${i}-${Math.random()}`,
                    file,
                    previewUrl: URL.createObjectURL(file),
                  }));
                  setPendingSpinVideo(null);
                  setPendingSpinFrames((prev) =>
                    mode === 'append' ? [...prev, ...mapped] : mapped
                  );
                }
              }}
              onReorderFrames={(ids) => spinReorderMutation.mutate(ids)}
              onReorderPendingFrames={setPendingSpinFrames}
              onDeleteAllFrames={() => {
                if (isEdit) {
                  spinDeleteMutation.mutate();
                } else {
                  setPendingSpinFrames([]);
                  setPendingSpinVideo(null);
                }
              }}
              onUploadVideo={(file) => {
                if (isEdit) {
                  spinVideoMutation.mutate(file);
                } else {
                  setPendingSpinFrames([]);
                  setPendingSpinVideo(file);
                }
              }}
              onUploadModel={(file) => {
                if (isEdit) {
                  modelUploadMutation.mutate(file);
                } else {
                  setPendingGlbModel(file);
                }
              }}
              onDeleteModel={() => {
                if (isEdit) {
                  modelDeleteMutation.mutate();
                } else {
                  setPendingGlbModel(null);
                }
              }}
            />

            {/* Listing Status Card */}
            <Card padding="md" className="flex flex-col gap-4">
              <h2 className="font-display text-base font-extrabold text-on-surface border-b border-outline-variant pb-2">
                Listing Status
              </h2>

              <Toggle
                checked={watched.status === 'SOLD'}
                label="Mark as Sold"
                description="Sold vehicles show a red badge and struck-through price."
                onChange={(checked) =>
                  setValue('status', checked ? 'SOLD' : 'AVAILABLE', {
                    shouldDirty: true,
                  })
                }
              />

              <Toggle
                checked={Boolean(watched.featured)}
                label="Featured on Homepage"
                description="Highlights this vehicle in Featured Cars in Kolathur."
                onChange={(checked) =>
                  setValue('featured', checked, { shouldDirty: true })
                }
              />
            </Card>

            {/* Live Customer Card Preview */}
            <Card padding="md" className="flex flex-col gap-3">
              <p className="text-xs font-semibold text-on-surface-variant">
                Customer Website Card Preview
              </p>
              <div className="rounded-card border border-outline-variant bg-surface-card overflow-hidden shadow-card">
                <div className="relative aspect-[4/3] w-full bg-surface-container overflow-hidden">
                  {previewCover ? (
                    <>
                      <img
                        src={previewCover}
                        alt=""
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-110 blur-xl opacity-30"
                      />
                      <img
                        src={previewCover}
                        alt="Customer preview"
                        className={cn(
                          'relative z-[1] h-full w-full object-contain',
                          previewIsSold && 'opacity-60 grayscale-[35%]'
                        )}
                      />
                    </>
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-xs text-on-surface-variant">
                      Upload a photo to preview
                    </div>
                  )}
                  <div className="absolute top-2.5 left-2.5 z-10">
                    {previewIsSold ? (
                      <Badge variant="sold">Sold</Badge>
                    ) : (
                      <Badge variant="t-board">T-Board</Badge>
                    )}
                  </div>
                  {!previewIsSold && watched.featured && (
                    <div className="absolute top-2.5 right-2.5">
                      <Badge variant="featured">Featured</Badge>
                    </div>
                  )}
                </div>
                <div className="p-3.5 flex flex-col gap-1">
                  <p className="font-display text-sm font-bold text-on-surface truncate">
                    {watched.title || 'Vehicle Title'}
                  </p>
                  <p
                    className={cn(
                      'font-display text-lg font-extrabold tabular-nums',
                      previewIsSold
                        ? 'line-through text-on-surface-variant'
                        : 'text-primary'
                    )}
                  >
                    {formatINR(Number(watched.price) || 0)}
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    {watched.year || 2022} &middot;{' '}
                    {formatKm(Number(watched.kmDriven) || 0)} &middot;{' '}
                    {previewFuel}
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* Mobile/Tablet Sticky Bottom Save & Cancel Bar (<1024px) */}
      <div className="lg:hidden sticky bottom-16 md:bottom-0 z-20 border-t border-outline-variant bg-surface-card/95 backdrop-blur-md rc-safe-bottom mt-4">
        <div className="rc-container-admin py-3 flex items-center justify-end gap-3">
          <Link to="/cars" className="flex-1 sm:flex-none">
            <Button variant="outline" fullWidth className="sm:w-32">
              Cancel
            </Button>
          </Link>
          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            leftIcon={<Save className="h-4 w-4" />}
            className="flex-1 sm:flex-none sm:w-48"
          >
            {isEdit ? 'Save Changes' : 'Save Vehicle'}
          </Button>
        </div>
      </div>

      {/* Unsaved Changes Warning Dialog */}
      <ResponsiveDialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title="Discard unsaved changes?"
      >
        <p className="text-sm text-on-surface-variant mb-5">
          You have unsaved changes on this vehicle form. Leaving now will discard them.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => blocker.reset?.()}>
            Stay on Page
          </Button>
          <Button variant="danger-soft" onClick={() => blocker.proceed?.()}>
            Discard Changes
          </Button>
        </div>
      </ResponsiveDialog>
    </form>
  );
};
