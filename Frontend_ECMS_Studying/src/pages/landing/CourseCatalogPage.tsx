import { useEffect, useState, useMemo, useRef, type ReactNode } from 'react';
import { Button, Dropdown, Input, Typography } from 'antd';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDownOutlined,
  BookOutlined,
  CalendarOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  CloseOutlined,
  CreditCardOutlined,
  DownOutlined,
  GlobalOutlined,
  PhoneOutlined,
  SearchOutlined,
  SendOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import toast from 'react-hot-toast';

import { courseApi } from '@/services/api/course';
import { enrollmentApi } from '@/services/api/enrollment';
import { useAuth } from '@/hooks/useAuth';
import MoneyDisplay from '@/components/common/MoneyDisplay';
import type { CategoryCourseCountResponse, CourseResponse } from '@/services/types/course';
import LeadRegistrationModal from '@/components/lead/LeadRegistrationModal';
import StudyMascot from '@/components/landing/StudyMascot';
import { useTranslation } from '@/hooks/useTranslation';
import { useLocaleStore } from '@/stores/localeStore';
import { translate } from '@/locales';
import { translatePublicCategory } from '@/locales/publicEn';

const { Title, Paragraph } = Typography;

const PAGE_SIZE = 8;
const SEARCH_DEBOUNCE_MS = 350;
const SUGGESTIONS = ['IELTS', 'TOEIC', 'TOEFL', 'VSTEP'];

const DAY_LABELS_VI = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const DAY_LABELS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type SortKey = 'default' | 'price-asc' | 'price-desc' | 'newest';

const SORT_VALUES: SortKey[] = ['default', 'price-asc', 'price-desc', 'newest'];

const timeShort = (value?: string) => (value ? value.slice(0, 5) : '');

const EMPTY_COURSE_IDS = new Set<number>();

export default function CourseCatalogPage() {
  const navigate = useNavigate();
  const { t, isEn } = useTranslation();
  const { isAuthenticated } = useAuth();
  const dayLabels = isEn ? DAY_LABELS_EN : DAY_LABELS_VI;

  const [courses, setCourses] = useState<CourseResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadedQueryKey, setLoadedQueryKey] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const latestRequestRef = useRef(0);

  const [searchText, setSearchText] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterType, setFilterType] = useState<string>('ALL');
  const [categoryId, setCategoryId] = useState<number | 'ALL'>('ALL');
  const [categoryCounts, setCategoryCounts] = useState<CategoryCourseCountResponse[]>([]);
  const [sortBy, setSortBy] = useState<SortKey>('default');

  const [ownedIds, setOwnedIds] = useState<Set<number>>(() => new Set());
  const [ownedReady, setOwnedReady] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  // Modal state for quick consultation
  const [consultModalOpen, setConsultModalOpen] = useState(false);
  const [consultCourse, setConsultCourse] = useState<CourseResponse | null>(null);

  // Map sort UI → backend sort params.
  const sortParams = useMemo<{ sortBy: string; sortDir: 'asc' | 'desc' }>(() => {
    switch (sortBy) {
      case 'price-asc':
        return { sortBy: 'price', sortDir: 'asc' };
      case 'price-desc':
        return { sortBy: 'price', sortDir: 'desc' };
      default:
        return { sortBy: 'createdAt', sortDir: 'desc' };
    }
  }, [sortBy]);

  // Khóa mô tả bộ lọc hiện tại — dùng để suy ra trạng thái loading mà
  // không cần setState đồng bộ trong effect.
  const queryKey = `${filterType}|${categoryId}|${debouncedSearch}|${sortParams.sortBy}|${sortParams.sortDir}`;
  const loading = loadedQueryKey !== queryKey;

  // Debounce keyword trước khi gọi server.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchText.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  // Tải trang đầu mỗi khi bộ lọc / từ khóa / sắp xếp thay đổi.
  useEffect(() => {
    const requestId = ++latestRequestRef.current;

    courseApi
      .search({
        page: 0,
        size: PAGE_SIZE,
        status: 'PUBLISHED',
        ...(filterType !== 'ALL' ? { type: filterType } : {}),
        ...(categoryId !== 'ALL' ? { categoryId } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        sortBy: sortParams.sortBy,
        sortDir: sortParams.sortDir,
      })
      .then((res) => {
        if (requestId !== latestRequestRef.current) return;
        setCourses(res?.content ?? []);
        setTotal(res?.totalElements ?? 0);
        setPage(0);
        setHasMore(Boolean(res && !res.last && (res.content?.length ?? 0) > 0));
      })
      .catch((err) => {
        if (requestId !== latestRequestRef.current) return;
        console.error(err);
        setCourses([]);
        setTotal(0);
        setPage(0);
        setHasMore(false);
        toast.error((err as { message?: string })?.message || translate(useLocaleStore.getState().locale, 'catalog.loadError', 'Lỗi khi tải danh mục khóa học'));
      })
      .finally(() => {
        if (requestId === latestRequestRef.current) setLoadedQueryKey(queryKey);
      });
  }, [filterType, categoryId, debouncedSearch, sortParams, queryKey]);

  // Badge số lượng khóa theo danh mục (độc lập với trang hiện tại).
  useEffect(() => {
    let active = true;
    courseApi
      .categoryCounts({
        status: 'PUBLISHED',
        ...(filterType !== 'ALL' ? { type: filterType } : {}),
      })
      .then((res) => {
        if (active) setCategoryCounts(res ?? []);
      })
      .catch(() => {
        if (active) setCategoryCounts([]);
      });
    return () => {
      active = false;
    };
  }, [filterType]);

  // Lấy danh sách khóa học đã mua/đã ghi danh để ẩn nút "Mua khóa học"
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    enrollmentApi
      .myEnrollments({ page: 0, size: 500 })
      .then((res) => {
        if (!active) return;
        setOwnedIds(new Set(
          (res.content ?? [])
            .filter((enrollment) => enrollment.status !== 'TERMINATED')
            .map((enrollment) => enrollment.courseId),
        ));
        setOwnedReady(true);
      })
      .catch(() => {
        if (!active) return;
        setOwnedIds(new Set());
        setOwnedReady(true);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const ownedCourseIds = isAuthenticated ? ownedIds : EMPTY_COURSE_IDS;
  const ownedLoading = isAuthenticated && !ownedReady;

  const categories = useMemo(
    () => [...categoryCounts].sort((a, b) => {
      const left = isEn ? translatePublicCategory(a.categoryName) : a.categoryName;
      const right = isEn ? translatePublicCategory(b.categoryName) : b.categoryName;
      return left.localeCompare(right, isEn ? 'en' : 'vi');
    }),
    [categoryCounts, isEn],
  );

  const categoryTotal = useMemo(
    () => categoryCounts.reduce((sum, category) => sum + category.count, 0),
    [categoryCounts],
  );

  const activeCategoryName = categoryId !== 'ALL'
    ? categories.find((category) => category.categoryId === categoryId)?.categoryName ?? ''
    : '';

  const hasActiveFilters = Boolean(searchText.trim()) || categoryId !== 'ALL' || filterType !== 'ALL';
  const remainingCourses = Math.max(total - courses.length, 0);

  const scrollToResults = () => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    resultsRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  const handleSearchChange = (value: string) => {
    setSearchText(value);
  };

  const handleCategoryFilterChange = (id: number | 'ALL') => {
    setCategoryId(id);
  };

  const handleSortChange = (sort: SortKey) => {
    setSortBy(sort);
  };

  const sortLabel = (sort: SortKey) => {
    if (sort === 'price-asc') return t('catalog.sortPriceAsc', 'Học phí thấp → cao');
    if (sort === 'price-desc') return t('catalog.sortPriceDesc', 'Học phí cao → thấp');
    if (sort === 'newest') return t('catalog.sortNewest', 'Mới nhất');
    return t('catalog.sortDefault', 'Phù hợp nhất');
  };

  const handleFilterTypeChange = (type: string) => {
    if (type === filterType) return;
    setFilterType(type);
    setCategoryId('ALL');
  };

  const handleResetFilters = () => {
    setSearchText('');
    setDebouncedSearch('');
    setCategoryId('ALL');
    setSortBy('default');
    setFilterType('ALL');
  };

  const handleLoadMore = () => {
    if (loading || loadingMore || !hasMore) return;
    const requestId = latestRequestRef.current;
    const nextPage = page + 1;
    setLoadingMore(true);

    courseApi
      .search({
        page: nextPage,
        size: PAGE_SIZE,
        status: 'PUBLISHED',
        ...(filterType !== 'ALL' ? { type: filterType } : {}),
        ...(categoryId !== 'ALL' ? { categoryId } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        sortBy: sortParams.sortBy,
        sortDir: sortParams.sortDir,
      })
      .then((res) => {
        if (requestId !== latestRequestRef.current) return;
        setCourses((prev) => [...prev, ...(res?.content ?? [])]);
        setPage(nextPage);
        setHasMore(Boolean(res && !res.last && (res.content?.length ?? 0) > 0));
      })
      .catch((err) => {
        if (requestId !== latestRequestRef.current) return;
        console.error(err);
        toast.error((err as { message?: string })?.message || translate(useLocaleStore.getState().locale, 'catalog.loadError', 'Lỗi khi tải danh mục khóa học'));
      })
      .finally(() => {
        setLoadingMore(false);
      });
  };

  const openConsult = (course: CourseResponse | null = null) => {
    setConsultCourse(course);
    setConsultModalOpen(true);
  };

  const handleOnlineCheckout = (course: CourseResponse, event?: React.MouseEvent) => {
    if (event) event.stopPropagation();
    if (course.courseType === 'ONLINE' && ownedCourseIds.has(course.id)) {
      toast.success(t('catalog.alreadyOwned', 'Bạn đã sở hữu khóa học này.'));
      return;
    }
    if (course.courseType === 'OFFLINE' && course.status !== 'FINISHED' && ownedCourseIds.has(course.id)) {
      toast(t('catalog.cannotRepurchase', 'Bạn đang trong thời gian học khóa này, chưa thể mua lại.'), { icon: '⏳' });
      return;
    }
    navigate(`/checkout/${course.id}`);
  };

  const typeLabel = (type: string) => (
    type === 'ONLINE'
      ? t('catalog.onlineShort', 'Online')
      : t('catalog.offlineShort', 'Offline')
  );

  const formatSchedule = (course: CourseResponse) =>
    (course.scheduleDays ?? [])
      .map((day) => dayLabels[day - 1] || `${t('catalog.day', 'Ngày')} ${day}`)
      .join(' · ');

  const buildMeta = (course: CourseResponse): { icon: ReactNode; text: string }[] => {
    const items: { icon: ReactNode; text: string }[] = [];

    if (course.teacherName) {
      items.push({ icon: <UserOutlined />, text: course.teacherName });
    }

    if (course.courseType === 'OFFLINE') {
      if (course.totalSessionsExpected) {
        items.push({
          icon: <BookOutlined />,
          text: `${course.totalSessionsExpected} ${t('catalog.sessions', 'buổi')}`,
        });
      }
      const schedule = formatSchedule(course);
      if (schedule) {
        items.push({ icon: <CalendarOutlined />, text: schedule });
      }
      if (course.sessionStartTime) {
        const start = timeShort(course.sessionStartTime);
        const end = timeShort(course.sessionEndTime);
        items.push({ icon: <ClockCircleOutlined />, text: end ? `${start} – ${end}` : start });
      }
    } else {
      items.push({ icon: <GlobalOutlined />, text: t('catalog.onlineFormatShort', 'Học trực tuyến') });
      items.push({
        icon: <BookOutlined />,
        text: course.learningMode === 'AUTONOMOUS'
          ? t('catalog.selfPaced', 'Tự học theo tiến độ')
          : t('catalog.guided', 'Lộ trình có hướng dẫn'),
      });
    }

    const baseItems = items.slice(0, 4);
    if (typeof course.maxStudents === 'number' && course.maxStudents > 0) {
      const remainingSeats = Math.max(0, course.maxStudents - (course.currentStudents ?? 0));
      baseItems.push({
        icon: <TeamOutlined />,
        text: remainingSeats > 0
          ? t('catalog.remainingSeats', 'Còn {count} chỗ').replace('{count}', String(remainingSeats))
          : t('catalog.fullSeats', 'Hết chỗ'),
      });
    }

    return baseItems;
  };

  const renderCard = (course: CourseResponse) => {
    const discount = !course.isFree && course.oldPrice && course.oldPrice > course.price
      ? Math.round(((course.oldPrice - course.price) / course.oldPrice) * 100)
      : 0;
    const onlineOwned = course.courseType === 'ONLINE' && ownedCourseIds.has(course.id);
    const offlineInProgress = course.courseType === 'OFFLINE'
      && course.status !== 'FINISHED'
      && ownedCourseIds.has(course.id);
    const categoryLabel = course.categoryName
      ? (isEn ? translatePublicCategory(course.categoryName) : course.categoryName)
      : null;

    return (
      <article className="cc-card" key={course.id}>
        <Link to={`/courses/${course.id}`} className="cc-card-main" aria-labelledby={`cc-course-${course.id}`}>
          <div className="cc-card-media" aria-hidden="true">
            {course.thumbnailUrl ? (
              <img src={course.thumbnailUrl} alt="" loading="lazy" />
            ) : (
              <span className="cc-card-fallback">
                <BookOutlined />
                <span>ECMS</span>
              </span>
            )}
            <span className={`cc-badge ${course.courseType === 'ONLINE' ? 'cc-badge--online' : 'cc-badge--offline'}`}>
              {typeLabel(course.courseType)}
            </span>
            {discount > 0 && <span className="cc-badge cc-badge--discount">-{discount}%</span>}
          </div>

          <div className="cc-card-body">
            <div className="cc-card-overline">
              {categoryLabel && <span className="cc-card-cat">{categoryLabel}</span>}
            </div>

            <h3 className="cc-card-title" id={`cc-course-${course.id}`}>
              {course.title}
            </h3>

            <p className="cc-card-desc">
              {course.shortDescription || t('catalog.defaultDescription', 'Khóa học cung cấp kiến thức toàn diện, lộ trình tối ưu.')}
            </p>

            <div className="cc-card-meta">
              {buildMeta(course).map((item, index) => (
                <span className="cc-meta-item" key={`${course.id}-${index}`}>
                  {item.icon}
                  {item.text}
                </span>
              ))}
            </div>
          </div>
        </Link>

        <div className="cc-card-buy">
          <Link to={`/courses/${course.id}`} className="cc-price cc-price-link" aria-label={`${course.title} — ${t('catalog.tuition', 'Học phí')}`}>
            <span className="cc-price-label">{t('catalog.tuition', 'Học phí')}</span>
            <strong className="cc-price-now">
              <MoneyDisplay value={course.isFree ? 0 : course.price} />
            </strong>
            {!course.isFree && course.oldPrice && course.oldPrice > course.price && (
              <del className="cc-price-old">
                <MoneyDisplay value={course.oldPrice} showFree={false} />
              </del>
            )}
          </Link>

          <div className="cc-buy-actions">
            {onlineOwned ? (
              <span className="cc-owned-pill">
                <CheckCircleFilled />
                {t('catalog.owned', 'Đã mua')}
              </span>
            ) : offlineInProgress ? (
              <Button
                type="primary"
                disabled
                title={t('catalog.inProgress', 'Bạn đang trong thời gian học khóa này, chưa thể mua lại.')}
                className="cc-btn-progress"
              >
                {t('catalog.inProgressButton', 'Đang trong thời gian khóa học')}
              </Button>
            ) : (
              <Button
                type="primary"
                icon={<CreditCardOutlined />}
                loading={course.courseType === 'ONLINE' && ownedLoading}
                onClick={(event) => handleOnlineCheckout(course, event)}
                className="cc-btn-buy"
              >
                {course.isFree ? t('catalog.start', 'Vào học') : t('catalog.buy', 'Mua ngay')}
              </Button>
            )}

            <div className="cc-btn-row">
              <Button
                type="default"
                icon={<SendOutlined />}
                onClick={() => openConsult(course)}
                className="cc-btn-link cc-btn-consult"
              >
                {t('catalog.advice', 'Tư vấn')}
              </Button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="cc-page">
      <section className="cc-hero">
        <div className="cc-hero-inner">
          <div className="cc-hero-copy">
            <Title level={1} className="cc-hero-title">
              {t('catalog.heroTitle1', 'Chọn đúng khóa học,')}{' '}
              <span className="cc-hero-highlight">{t('catalog.heroTitle2', 'đi đúng lộ trình.')}</span>
            </Title>
            <Paragraph className="cc-hero-lead">
              {t('catalog.heroLead', 'Hàng trăm khóa học được thiết kế theo mục tiêu riêng. Lọc theo hình thức, chủ đề hoặc tìm kiếm để chọn khóa phù hợp — và nhận tư vấn lộ trình miễn phí từ ECMS.')}
            </Paragraph>

            <div className="cc-search">
              <Input
                className="cc-search-input"
                size="large"
                value={searchText}
                onChange={(event) => handleSearchChange(event.target.value)}
                onPressEnter={scrollToResults}
                placeholder={t('catalog.search', 'Tìm kiếm theo tên khóa học hoặc nội dung...')}
                prefix={<SearchOutlined />}
                allowClear
                aria-label={t('catalog.search', 'Tìm kiếm theo tên khóa học hoặc nội dung...')}
              />
              <Button type="primary" className="cc-search-btn" onClick={scrollToResults}>
                {t('catalog.searchButton', 'Tìm khóa học')}
              </Button>
            </div>

            <div className="cc-search-tags">
              <span>{t('catalog.popular', 'Phổ biến:')}</span>
              {SUGGESTIONS.map((keyword) => (
                <button
                  type="button"
                  key={keyword}
                  onClick={() => {
                    handleSearchChange(keyword);
                    scrollToResults();
                  }}
                >
                  {keyword}
                </button>
              ))}
            </div>
          </div>

          <aside className="cc-hero-mascot" aria-label={t('catalog.mascotAria', 'Học viên ECMS học tiếng Anh')}>
            <span className="cc-hero-mascot-glow" aria-hidden="true" />
            <span className="cc-hero-mascot-orbit" aria-hidden="true" />
            <StudyMascot className="cc-hero-mascot-svg" bubbleText="ABC" />
            <span className="cc-hero-mascot-caption">
              {t('catalog.mascotCaption', 'Học tiếng Anh cùng ECMS')}
            </span>
          </aside>
        </div>
      </section>

      <div className="cc-shell">
        <div className="cc-layout">
          <aside className="cc-rail" aria-label={t('catalog.filtersAria', 'Bộ lọc khóa học')}>
            <div className="cc-rail-block">
              <h2 className="cc-rail-title">{t('catalog.formatLabel', 'Hình thức học')}</h2>
              <div className="cc-rail-options">
                {[
                  { value: 'ALL', label: t('catalog.allModes', 'Tất cả hình thức') },
                  { value: 'OFFLINE', label: t('catalog.offline', 'Trực tiếp (Offline)') },
                  { value: 'ONLINE', label: t('catalog.online', 'Trực tuyến (Online)') },
                ].map((option) => (
                  <button
                    type="button"
                    key={option.value}
                    className={`cc-rail-option${filterType === option.value ? ' is-active' : ''}`}
                    onClick={() => handleFilterTypeChange(option.value)}
                    aria-pressed={filterType === option.value}
                  >
                    <span>{option.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {categories.length > 0 && (
              <div className="cc-rail-block">
                <h2 className="cc-rail-title">{t('catalog.categoryLabel', 'Chủ đề khóa học')}</h2>
                <div className="cc-rail-options cc-rail-options--cats">
                  <button
                    type="button"
                    className={`cc-rail-option${categoryId === 'ALL' ? ' is-active' : ''}`}
                    onClick={() => handleCategoryFilterChange('ALL')}
                    aria-pressed={categoryId === 'ALL'}
                  >
                    <span>{t('catalog.allCategories', 'Tất cả chủ đề')}</span>
                    <span className="cc-rail-count">{categoryTotal}</span>
                  </button>
                  {categories.map((category) => (
                    <button
                      type="button"
                      key={category.categoryId}
                      className={`cc-rail-option${categoryId === category.categoryId ? ' is-active' : ''}`}
                      onClick={() => handleCategoryFilterChange(category.categoryId)}
                      aria-pressed={categoryId === category.categoryId}
                    >
                      <span>{isEn ? translatePublicCategory(category.categoryName) : category.categoryName}</span>
                      <span className="cc-rail-count">{category.count}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

          </aside>

          <div className="cc-main">
            <div className="cc-toolbar" ref={resultsRef} id="cc-results">
              <div className="cc-result-count" aria-live="polite">
                <strong>{total}</strong>{' '}
                {t('catalog.resultsLabel', 'khóa học phù hợp')}
              </div>
              <div className="cc-toolbar-controls">
                <Input
                  className="cc-toolbar-search"
                  value={searchText}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  placeholder={t('catalog.quickSearch', isEn ? 'Quick search courses...' : 'Tìm nhanh khóa học...')}
                  prefix={<SearchOutlined />}
                  allowClear
                  aria-label={t('catalog.search', isEn ? 'Search courses by name or description' : 'Tìm kiếm khóa học theo tên hoặc nội dung')}
                />
                <div className="cc-sort">
                  <span>{t('catalog.sortBy', 'Sắp xếp')}</span>
                  <Dropdown
                    menu={{
                      items: SORT_VALUES.map((value) => ({
                        key: value,
                        label: <span className={`cc-sort-menu-item${sortBy === value ? ' is-active' : ''}`}>{sortLabel(value)}</span>,
                        style: { padding: 2, backgroundColor: 'transparent' },
                      })),
                      selectedKeys: [sortBy],
                      onClick: ({ key }) => handleSortChange(key as SortKey),
                      style: {
                        minWidth: 210,
                        padding: 6,
                        border: '1px solid #dbe6f3',
                        borderRadius: 12,
                        boxShadow: '0 18px 36px -20px rgba(35, 38, 47, 0.45)',
                      },
                    }}
                    placement="bottomRight"
                    trigger={['click']}
                  >
                    <Button className="cc-sort-select" aria-label={`${t('catalog.sortBy', 'Sắp xếp')}: ${sortLabel(sortBy)}`}>
                      <span>{sortLabel(sortBy)}</span>
                      <DownOutlined />
                    </Button>
                  </Dropdown>
                </div>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="cc-active-filters">
                {searchText.trim() && (
                  <button type="button" className="cc-active-pill" onClick={() => handleSearchChange('')}>
                    “{searchText.trim()}”
                    <CloseOutlined />
                  </button>
                )}
                {categoryId !== 'ALL' && (
                  <button type="button" className="cc-active-pill" onClick={() => handleCategoryFilterChange('ALL')}>
                    {activeCategoryName ? (isEn ? translatePublicCategory(activeCategoryName) : activeCategoryName) : t('catalog.categoryLabel', 'Chủ đề khóa học')}
                    <CloseOutlined />
                  </button>
                )}
                {filterType !== 'ALL' && (
                  <button type="button" className="cc-active-pill" onClick={() => handleFilterTypeChange('ALL')}>
                    {typeLabel(filterType)}
                    <CloseOutlined />
                  </button>
                )}
                <button type="button" className="cc-active-clear" onClick={handleResetFilters}>
                  {t('catalog.clearAll', 'Xóa tất cả')}
                </button>
              </div>
            )}

            {loading ? (
              <div className="cc-list" aria-busy="true" aria-label={t('catalog.loading', 'Đang tải danh mục khóa học')}>
                {Array.from({ length: 4 }).map((_, index) => (
                  <div className="cc-card cc-card--skeleton" key={index} aria-hidden="true">
                    <div className="cc-skeleton-media" />
                    <div className="cc-skeleton-body">
                      <span />
                      <span />
                      <span />
                    </div>
                    <div className="cc-skeleton-buy" />
                  </div>
                ))}
              </div>
            ) : courses.length === 0 ? (
              <div className="cc-empty">
                <span className="cc-empty-icon" aria-hidden="true">
                  <SearchOutlined />
                </span>
                <h3>{t('catalog.emptyTitle', 'Chưa tìm thấy khóa học phù hợp')}</h3>
                <p>{t('catalog.emptyDesc', 'Thử một từ khóa khác, chọn chủ đề khác hoặc xóa bộ lọc để xem toàn bộ danh mục.')}</p>
                <div className="cc-empty-actions">
                  <Button onClick={handleResetFilters} className="cc-btn-ghost">
                    {t('catalog.reset', 'Xóa bộ lọc')}
                  </Button>
                  <Button type="primary" icon={<SendOutlined />} onClick={() => openConsult(null)}>
                    {t('catalog.advice', 'Tư vấn')}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="cc-list">
                  {courses.map(renderCard)}
                </div>

                {hasMore && (
                  <div className="cc-load-more">
                    <Button icon={<ArrowDownOutlined />} loading={loadingMore} onClick={handleLoadMore}>
                      {t('catalog.loadMore', 'Xem thêm khóa học')}
                    </Button>
                    <span>
                      {t('catalog.shown', 'Đã hiển thị')} {courses.length}
                      {remainingCourses > 0 ? ` / ${total}` : ''}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <section className="cc-cta">
          <span className="cc-cta-glow" aria-hidden="true" />
          <div className="cc-cta-inner">
            <div className="cc-cta-copy">
              <h2 className="cc-cta-title">{t('catalog.ctaTitle', 'Chưa chắc khóa nào phù hợp với bạn?')}</h2>
              <p className="cc-cta-desc">
                {t('catalog.ctaDesc', 'Làm bài kiểm tra đầu vào miễn phí hoặc để lại số điện thoại — chuyên viên ECMS sẽ giúp bạn chọn đúng khóa và đúng lộ trình.')}
              </p>
            </div>
            <div className="cc-cta-actions">
              <Button type="primary" icon={<SendOutlined />} className="cc-cta-primary" onClick={() => openConsult(null)}>
                {t('catalog.ctaPrimary', 'Nhận tư vấn miễn phí')}
              </Button>
              <Button icon={<PhoneOutlined />} href="tel:19008888" className="cc-cta-ghost">
                1900 8888
              </Button>
            </div>
          </div>
        </section>
      </div>

      {/* Lead Registration Modal */}
      <LeadRegistrationModal
        open={consultModalOpen}
        initialCourseId={consultCourse?.id}
        initialCourseTitle={consultCourse?.title}
        onClose={() => {
          setConsultModalOpen(false);
          setConsultCourse(null);
        }}
      />
    </div>
  );
}
