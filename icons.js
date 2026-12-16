const paths={
  folder:'M3 6a2 2 0 0 1 2-2h5l2.4 3H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 10h18',
  start:'M13 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M3 12h12m-5-5 5 5-5 5',
  during:'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM8 12l2.5 2.5L16 9',
  hourglass:'M5 3h14M5 21h14M7 3v4c0 2 2.5 4 5 5 2.5-1 5-3 5-5V3M7 21v-4c0-2 2.5-4 5-5 2.5 1 5 3 5 5v4M7.5 8h9',
  desk:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h2m4 0h12M8 3v6m10 0v6M6 15v6',
  time:'M4 7h16M6 2v4m12-4v4M5 4h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM7 11h2m3 0h5M7 16h2m3 0h5',
  mic:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8',
  wave:'M3 10v4m4-9v14m5-17v20m5-15v10m4-7v4',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM9 10a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
  settings:'M9 4 10 2h4l1 2 2 1 2-.5 2 3-1 2.5v4l1 2.5-2 3-2-.5-2 1-1 2h-4l-1-2-2-1-2 .5-2-3L4 14v-4L3 7.5l2-3 2 .5ZM8.5 12a3.5 3.5 0 1 1 7 0 3.5 3.5 0 1 1-7 0',
  clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6v6l4 2',
  power:'M12 2v10M6 5a9 9 0 1 0 12 0',stop:'M5 5h14v14H5Z',
  play:'M6 4l13 8-13 8Z',phones:'M3 15v-3a9 9 0 1 1 18 0v3M3 14h4v7H5q-2 0-2-2ZM21 14h-4v7h2q2 0 2-2Z',
  x:'m6 6 12 12M6 18 18 6',down:'m6 9 6 6 6-6',up:'m6 15 6-6 6 6',
  plus:'M4 12h16M12 4v16',edit:'m4 16 13-13 4 4L8 20l-5 1Zm11-11 4 4',
  list:'M3 5h18M3 12h18M3 19h18',arrow:'m9 6 6 6-6 6',text:'M4 3h16v18H4ZM8 8h8m-8 4h8m-8 4h5',
  transfer:'M3 7h17l-4-4M21 17H4l4 4',train:'M5 16V6q0-3 3-3h8q3 0 3 3v10q0 2-2 2H7q-2 0-2-2ZM5 11h14M8 15h.3m7.4 0h.3M8 18l-3 4m11-4 3 4M12 3v8',
  search:'M4 10a6.5 6.5 0 1 1 13 0 6.5 6.5 0 1 1-13 0ZM15 15l6 6',check:'M4 12l5 5L20 6',upload:'M3 15v5h18v-5M12 16V3m-5 5 5-5 5 5'
};
export const icon=name=>'<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="'+(['play','stop'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>';
