import { Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { useState, useEffect, useRef } from 'react';
import { useDebounce } from '@/hooks/useDebounce';

interface Props {
  value?: string;
  onSearch: (value: string) => void;
  placeholder?: string;
  delay?: number;
  width?: number | string;
}

const SearchInput = ({
  value: propValue,
  onSearch,
  placeholder = 'Tìm kiếm...',
  delay = 500,
  width = 320,
}: Props) => {
  const [value, setValue] = useState(propValue ?? '');
  const debounced = useDebounce(value, delay);
  const onSearchRef = useRef(onSearch);
  onSearchRef.current = onSearch;
  const lastEmittedRef = useRef(propValue ?? '');

  // Synchronize with external value prop (e.g., reset button)
  useEffect(() => {
    if (propValue !== undefined && propValue !== lastEmittedRef.current) {
      lastEmittedRef.current = propValue;
      setValue(propValue);
    }
  }, [propValue]);

  useEffect(() => {
    if (debounced === lastEmittedRef.current) return;
    lastEmittedRef.current = debounced;
    onSearchRef.current(debounced);
  }, [debounced]);

  const handlePressEnter = () => {
    if (value === lastEmittedRef.current) return;
    lastEmittedRef.current = value;
    onSearchRef.current(value);
  };

  return (
    <Input
      allowClear
      prefix={<SearchOutlined style={{ color: '#94a3b8', marginRight: 4 }} />}
      placeholder={placeholder}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onPressEnter={handlePressEnter}
      style={{
        width,
        borderRadius: 8,
        height: 38,
        fontSize: 13,
        borderColor: '#e2e8f0',
        boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
        transition: 'all 0.2s ease',
      }}
    />
  );
};

export default SearchInput;
