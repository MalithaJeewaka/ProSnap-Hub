import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Search, Filter, RefreshCcw, Check, Package, Camera, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FilterSidebarProps {
  onSearchChange: (val: string) => void;
  selectedStatuses: string[];
  onStatusesChange: (statuses: string[]) => void;
  selectedCategories: string[];
  onCategoriesChange: (categories: string[]) => void;
}

const STATUS_OPTIONS = [
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'IN_USE', label: 'In Use' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
  { value: 'RETIRED', label: 'Retired' },
  { value: 'LOST', label: 'Lost' },
];

export function FilterSidebar({
  onSearchChange,
  selectedStatuses,
  onStatusesChange,
  selectedCategories,
  onCategoriesChange,
}: FilterSidebarProps) {
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  // Use Query Cache mostly
  const { data: equipment } = useQuery({ 
      queryKey: ['equipment'], 
      queryFn: async () => (await api.get('/equipment')).data 
  });
  
  const { data: kits } = useQuery({ 
      queryKey: ['equipment-kits'], 
      queryFn: async () => (await api.get('/equipment-kits')).data 
  });

  const { data: categories } = useQuery({
      queryKey: ['equipment-categories'],
      queryFn: async () => (await api.get('/equipment-categories')).data,
  });

  const toggleStatus = (status: string, checked: boolean) => {
    if (checked) {
      onStatusesChange([...selectedStatuses, status]);
    } else {
      onStatusesChange(selectedStatuses.filter((s) => s !== status));
    }
  };

  const toggleCategory = (categoryId: string, checked: boolean) => {
    if (checked) {
      onCategoriesChange([...selectedCategories, categoryId]);
    } else {
      onCategoriesChange(selectedCategories.filter((c) => c !== categoryId));
    }
  };

  const handleSelect = (val: string) => {
      setSearchValue(val);
      onSearchChange(val); // Trigger parent filter
      setOpen(false);
  };

  return (
    <div className="w-64 border-r bg-card flex flex-col h-full">
      <div className="p-4 border-b">
        <h3 className="font-semibold flex items-center gap-2 mb-4">
          <Filter className="h-4 w-4" /> Filters
        </h3>
        
        {/* Custom Autocomplete Search */ }
        <div className="relative">
             <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input 
                    placeholder="Search assets or kits..." 
                    className="pl-8 pr-8"
                    value={searchValue}
                    onChange={(e) => {
                        setSearchValue(e.target.value);
                        setOpen(true);
                        if(e.target.value === '') onSearchChange('');
                    }}
                    onFocus={() => setOpen(true)}
                />
                {searchValue && (
                    <Button 
                        variant="ghost" 
                        size="icon" 
                        className="absolute right-0 top-0 h-9 w-9 text-muted-foreground hover:text-foreground"
                        onClick={() => {
                            setSearchValue('');
                            onSearchChange('');
                            setOpen(false);
                        }}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                )}
             </div>

             {/* Dropdown Results */}
             {open && searchValue && (
                 <div className="absolute top-10 left-0 w-full z-50 bg-popover text-popover-foreground border rounded-md shadow-md p-1">
                     <ScrollArea className="h-[300px]">
                         {/* Manual Filter & Render */}
                         {(() => {
                             const lower = searchValue.toLowerCase();
                             const filteredKits = kits?.filter((k: any) => k.name.toLowerCase().includes(lower)) || [];
                             const filteredItems = equipment?.filter((i: any) => i.name.toLowerCase().includes(lower) || i.serialNumber?.toLowerCase().includes(lower)) || [];

                             if (filteredKits.length === 0 && filteredItems.length === 0) {
                                 return <div className="p-3 text-sm text-muted-foreground text-center">No results found.</div>
                             }

                             return (
                                 <div className="space-y-2">
                                     {filteredKits.length > 0 && (
                                         <div>
                                             <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground bg-muted/20">Kits & Bundles</div>
                                             {filteredKits.map((kit: any) => (
                                                 <div 
                                                    key={kit.id}
                                                    className="flex items-center gap-2 px-2 py-2 text-sm cursor-pointer hover:bg-accent hover:text-accent-foreground rounded-sm"
                                                    onClick={() => {
                                                        setSearchValue(kit.name);
                                                        onSearchChange(kit.name);
                                                        setOpen(false);
                                                    }}
                                                 >
                                                     <Package className="h-4 w-4 text-muted-foreground" />
                                                     <span>{kit.name}</span>
                                                 </div>
                                             ))}
                                         </div>
                                     )}
                                     
                                     {filteredItems.length > 0 && (
                                         <div>
                                              <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground bg-muted/20">Individual Assets</div>
                                              {filteredItems.map((item: any) => (
                                                 <div 
                                                    key={item.id}
                                                    className="flex items-center gap-2 px-2 py-2 text-sm cursor-pointer hover:bg-accent hover:text-accent-foreground rounded-sm"
                                                    onClick={() => {
                                                        setSearchValue(item.name);
                                                        onSearchChange(item.name);
                                                        setOpen(false);
                                                    }}
                                                 >
                                                     <Camera className="h-4 w-4 text-muted-foreground" />
                                                     <div className="flex flex-col">
                                                        <span>{item.name}</span>
                                                        {item.serialNumber && <span className="text-[10px] text-muted-foreground">SN: {item.serialNumber}</span>}
                                                     </div>
                                                 </div>
                                             ))}
                                         </div>
                                     )}
                                 </div>
                             );
                         })()}
                     </ScrollArea>
                 </div>
             )}
        </div>

      </div>

      <ScrollArea className="flex-1 p-4">
        <div className="space-y-6">
          {/* Status Filter */}
          <div className="space-y-3">
             <Label className="text-xs uppercase text-muted-foreground font-bold">Status</Label>
             <div className="space-y-2">
                {STATUS_OPTIONS.map((status) => (
                    <div key={status.value} className="flex items-center space-x-2">
                        <Checkbox
                          id={`status-${status.value}`}
                          checked={selectedStatuses.includes(status.value)}
                          onCheckedChange={(checked) => toggleStatus(status.value, checked === true)}
                        />
                        <label htmlFor={`status-${status.value}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                            {status.label}
                        </label>
                    </div>
                ))}
             </div>
          </div>
          {/* Categories Filter */}
          <div className="space-y-3">
             <Label className="text-xs uppercase text-muted-foreground font-bold">Categories</Label>
             <div className="space-y-2">
                {categories?.map((cat: any) => (
                    <div key={cat.id} className="flex items-center space-x-2">
                        <Checkbox
                          id={`cat-${cat.id}`}
                          checked={selectedCategories.includes(cat.id)}
                          onCheckedChange={(checked) => toggleCategory(cat.id, checked === true)}
                        />
                        <label htmlFor={`cat-${cat.id}`} className="text-sm font-medium leading-none">
                            {cat.name}
                        </label>
                    </div>
                ))}
                {(!categories || categories.length === 0) && (
                  <p className="text-xs text-muted-foreground">No categories</p>
                )}
             </div>
          </div>
        </div>
      </ScrollArea>

      <div className="p-4 border-t bg-muted/10">
        <Button 
            variant="outline" 
            className="w-full" 
            size="sm"
            onClick={() => {
                setSearchValue('');
                onSearchChange('');
                onStatusesChange([]);
                onCategoriesChange([]);
            }}
        >
            <RefreshCcw className="mr-2 h-3 w-3" /> Reset Filters
        </Button>
      </div>
    </div>
  );
}
