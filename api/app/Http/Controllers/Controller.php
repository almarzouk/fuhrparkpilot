<?php

namespace App\Http\Controllers;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

abstract class Controller
{
    /**
     * One pagination/sorting contract for every list endpoint:
     * ?page=&per_page=(max 100)&sort=field|-field  →  { data, meta: { page, per_page, total, last_page } }
     *
     * @param  list<string>  $sortable
     */
    protected function paginate(Request $request, Builder $query, string $resource, array $sortable = [], ?string $defaultSort = null, array $additional = []): JsonResponse
    {
        $sort = (string) $request->query('sort', $defaultSort ?? '');
        $field = ltrim($sort, '-');
        if ($field !== '' && in_array($field, $sortable, true)) {
            $query->orderBy($field, str_starts_with($sort, '-') ? 'desc' : 'asc');
        }
        $query->orderBy($query->getModel()->getQualifiedKeyName(), 'desc');
        $perPage = min(100, max(1, (int) $request->query('per_page', 25)));
        $page = $query->paginate($perPage);

        $collection = $resource::collection($page->getCollection());
        if ($additional) {
            $collection->each(fn ($r) => $r->additional($additional));
        }

        return response()->json([
            'data' => $collection->resolve($request),
            'meta' => [
                'page' => $page->currentPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
                'last_page' => $page->lastPage(),
            ],
        ]);
    }

    protected function search(Builder $query, ?string $term, array $columns): Builder
    {
        $term = trim((string) $term);
        if ($term === '') {
            return $query;
        }
        $like = '%'.str_replace(['%', '_'], ['\%', '\_'], $term).'%';

        return $query->where(function ($q) use ($columns, $like) {
            foreach ($columns as $c) {
                $q->orWhere($c, 'like', $like);
            }
        });
    }
}
