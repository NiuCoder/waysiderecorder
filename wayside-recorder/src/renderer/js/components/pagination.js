/**
 * 分页组件
 */

let callbacks = {};
let state = { page: 1, pageSize: 50, total: 0, totalPages: 0 };

const Pagination = {
  /**
   * 初始化分页组件
   * @param {Object} options
   */
  init(options) {
    callbacks = options;
    this.bindEvents();
  },

  /**
   * 绑定事件
   */
  bindEvents() {
    // 首页
    document.getElementById('btn-first-page')?.addEventListener('click', () => {
      if (state.page > 1) {
        callbacks.onPageChange?.(1);
      }
    });

    // 上一页
    document.getElementById('btn-prev-page')?.addEventListener('click', () => {
      if (state.page > 1) {
        callbacks.onPageChange?.(state.page - 1);
      }
    });

    // 下一页
    document.getElementById('btn-next-page')?.addEventListener('click', () => {
      if (state.page < state.totalPages) {
        callbacks.onPageChange?.(state.page + 1);
      }
    });

    // 末页
    document.getElementById('btn-last-page')?.addEventListener('click', () => {
      if (state.page < state.totalPages) {
        callbacks.onPageChange?.(state.totalPages);
      }
    });

    // 页码输入
    const pageInput = document.getElementById('current-page-input');
    pageInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const page = parseInt(pageInput.value, 10);
        if (page >= 1 && page <= state.totalPages) {
          callbacks.onPageChange?.(page);
        } else {
          pageInput.value = state.page;
        }
      }
    });

    // 每页条数
    document.getElementById('page-size-select')?.addEventListener('change', (e) => {
      callbacks.onPageSizeChange?.(parseInt(e.target.value, 10));
    });
  },

  /**
   * 渲染分页组件
   * @param {Object} pagination
   */
  render(pagination) {
    state = { ...state, ...pagination };

    const pageInput = document.getElementById('current-page-input');
    const totalPagesEl = document.getElementById('total-pages');
    const btnFirst = document.getElementById('btn-first-page');
    const btnPrev = document.getElementById('btn-prev-page');
    const btnNext = document.getElementById('btn-next-page');
    const btnLast = document.getElementById('btn-last-page');

    if (pageInput) pageInput.value = state.page;
    if (totalPagesEl) totalPagesEl.textContent = state.totalPages;

    // 更新按钮状态
    if (btnFirst) btnFirst.disabled = state.page <= 1;
    if (btnPrev) btnPrev.disabled = state.page <= 1;
    if (btnNext) btnNext.disabled = state.page >= state.totalPages;
    if (btnLast) btnLast.disabled = state.page >= state.totalPages;
  },

  /**
   * 获取当前页码
   */
  getCurrentPage() {
    return state.page;
  },

  /**
   * 获取每页条数
   */
  getPageSize() {
    return state.pageSize;
  },
};

export default Pagination;
