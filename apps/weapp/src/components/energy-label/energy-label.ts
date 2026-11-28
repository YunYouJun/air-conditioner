import { getAcEnergyLabelText } from '@yunlefun-home/air-conditioner-core'
import { AC_ENERGY_LABEL_VIEW } from '../../utils/view-model'

Component({
  options: {
    virtualHost: true,
  },

  data: {
    topRows: AC_ENERGY_LABEL_VIEW.topRows,
    detailRows: AC_ENERGY_LABEL_VIEW.detailRows,
    footerRow: AC_ENERGY_LABEL_VIEW.footerRow,
    levels: AC_ENERGY_LABEL_VIEW.levels,
    ariaLabel: getAcEnergyLabelText(),
  },
})
