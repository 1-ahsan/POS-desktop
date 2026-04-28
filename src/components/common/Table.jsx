import { useState, useMemo } from 'react';
import { ChevronUp, ChevronDown, Search } from 'lucide-react';

export default function Table({
  columns,
  headers,
  data = [],
  renderRow,
  renderCell,
  searchable = false,
  sortable = false,
  onRowClick,
  emptyMessage = 'No data available'
}) {
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [searchTerm, setSearchTerm] = useState('');

  const handleSort = (key) => {
    if (!sortable) return;

    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedData = useMemo(() => {
    let sortableData = [...data];

    if (searchable && searchTerm) {
      sortableData = sortableData.filter(row =>
        Object.values(row).some(value =>
          String(value).toLowerCase().includes(searchTerm.toLowerCase())
        )
      );
    }

    if (sortConfig.key) {
      sortableData.sort((a, b) => {
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];

        if (aValue < bValue) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }

    return sortableData;
  }, [data, sortConfig, searchTerm, searchable]);

  return (
    <div className="space-y-4">
      {searchable && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#aeaeb2] dark:text-[#52525b]" />
          <input
            type="text"
            placeholder="Search..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#fefefe] dark:bg-[#18181b] border border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#27272a] rounded-lg text-[#48484a] dark:text-[#fafafa] text-sm placeholder-[#aeaeb2] dark:placeholder-[#52525b] focus:outline-none focus:border-[#c0c0c2] dark:focus:border-[#3f3f46] focus:bg-[#ffffff] dark:focus:bg-[#1f1f23] hover:border-[#d4d4d6] dark:hover:border-[#3f3f46] transition-all duration-150"
          />
        </div>
      )}

      <div className="overflow-x-auto border border-[#e8e8ea] dark:border-[#e8e8ea] dark:border-[#1f1f23] rounded-xl">
        <table className="min-w-full">
          <thead className="bg-[#f7f7f8] dark:bg-[#0a0a0b]">
            <tr>
              {headers ? (
                headers.map((header, index) => (
                  <th
                    key={index}
                    className="px-5 py-3 text-left text-xs font-medium text-[#636366] dark:text-[#52525b] uppercase tracking-wider"
                  >
                    {header}
                  </th>
                ))
              ) : (
                columns?.map((column) => (
                  <th
                    key={column.key}
                    className={`px-5 py-3 text-left text-xs font-medium text-[#636366] dark:text-[#52525b] uppercase tracking-wider ${
                      sortable && column.sortable !== false ? 'cursor-pointer hover:text-[#8e8e93] dark:hover:text-[#71717a] transition-colors' : ''
                    }`}
                    onClick={() => column.sortable !== false && handleSort(column.key)}
                  >
                    <div className="flex items-center space-x-1">
                      <span>{column.label}</span>
                      {sortable && column.sortable !== false && sortConfig.key === column.key && (
                        sortConfig.direction === 'asc' ? (
                          <ChevronUp className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )
                      )}
                    </div>
                  </th>
                ))
              )}
            </tr>
          </thead>
          <tbody className="bg-[#fefefe] dark:bg-[#111113] divide-y divide-[#e8e8ea] dark:divide-[#1f1f23]">
            {sortedData.length === 0 ? (
              <tr>
                <td
                  colSpan={headers ? headers.length : (columns?.length || 1)}
                  className="px-5 py-10 text-center text-sm text-[#aeaeb2] dark:text-[#52525b]"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : renderRow ? (
              sortedData.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className={`transition-colors ${
                    onRowClick ? 'cursor-pointer hover:bg-[#f0f0f1] dark:hover:bg-[#18181b]' : ''
                  }`}
                  onClick={() => onRowClick && onRowClick(row)}
                >
                  {renderRow(row)}
                </tr>
              ))
            ) : (
              sortedData.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className={`transition-colors ${
                    onRowClick ? 'cursor-pointer hover:bg-[#f0f0f1] dark:hover:bg-[#18181b]' : ''
                  }`}
                  onClick={() => onRowClick && onRowClick(row)}
                >
                  {columns?.map((column) => (
                    <td
                      key={column.key}
                      className="px-5 py-3.5 whitespace-nowrap text-sm text-[#636366] dark:text-[#a1a1aa]"
                    >
                      {renderCell 
                        ? renderCell(row, column.key)
                        : column.render 
                        ? column.render(row[column.key], row) 
                        : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
