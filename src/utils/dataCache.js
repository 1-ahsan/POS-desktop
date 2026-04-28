/**
 * Simple in-memory cache for database queries
 * Dramatically improves performance by avoiding redundant database calls
 */

const cache = {
  data: {},
  timestamps: {},
  ttl: 5000 // 5 seconds cache TTL - faster refresh for better UX
};

export const dataCache = {
  get(key) {
    const now = Date.now();
    const timestamp = cache.timestamps[key];
    
    // Return cached data if it exists and hasn't expired
    if (cache.data[key] && timestamp && (now - timestamp) < cache.ttl) {
      return cache.data[key];
    }
    
    return null;
  },

  set(key, data) {
    cache.data[key] = data;
    cache.timestamps[key] = Date.now();
  },

  invalidate(key) {
    delete cache.data[key];
    delete cache.timestamps[key];
  },

  invalidateAll() {
    cache.data = {};
    cache.timestamps = {};
  },

  // Invalidate specific data types
  invalidatePattern(pattern) {
    Object.keys(cache.data).forEach(key => {
      if (key.includes(pattern)) {
        delete cache.data[key];
        delete cache.timestamps[key];
      }
    });
  }
};

/**
 * Wrapper for database calls with caching
 */
export async function cachedCall(key, fetchFunction, forceRefresh = false) {
  // Check cache first
  if (!forceRefresh) {
    const cached = dataCache.get(key);
    if (cached !== null) {
      return cached;
    }
  }

  // Fetch fresh data
  const data = await fetchFunction();
  
  // Cache it
  dataCache.set(key, data);
  
  return data;
}
