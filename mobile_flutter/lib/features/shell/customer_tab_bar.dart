import 'package:flutter/material.dart' hide Text;
import 'package:flutter/services.dart';
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:scorenow_mobile/core/theme.dart';

class _TabItem {
  const _TabItem(this.label, this.icon, this.activeIcon);

  final String label;
  final IconData icon;
  final IconData activeIcon;
}

const _items = [
  _TabItem('Home', Icons.home_outlined, Icons.home_rounded),
  _TabItem('Credit Score', Icons.speed_outlined, Icons.speed_rounded),
  _TabItem(
    'Build Score',
    Icons.rocket_launch_outlined,
    Icons.rocket_launch_rounded,
  ),
  _TabItem(
    'Payments',
    Icons.account_balance_wallet_outlined,
    Icons.account_balance_wallet_rounded,
  ),
  _TabItem('Profile', Icons.person_outline_rounded, Icons.person_rounded),
];

// Build Score is the raised centre action.
const _featuredIndex = 2;
const _idleTint = Color(0xFF8A94A8);
const _barHeight = 66.0;

class CustomerTabBar extends StatelessWidget {
  const CustomerTabBar({
    super.key,
    required this.currentIndex,
    required this.onTap,
  });

  final int currentIndex;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    return Container(
      height: _barHeight + bottomInset,
      padding: EdgeInsets.only(bottom: bottomInset),
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
        boxShadow: [
          BoxShadow(
            color: Color(0x1A08358A),
            blurRadius: 24,
            offset: Offset(0, -6),
          ),
        ],
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (var i = 0; i < _items.length; i++)
            Expanded(
              child: i == _featuredIndex
                  ? _FeaturedTab(
                      item: _items[i],
                      focused: i == currentIndex,
                      onTap: () => _select(i),
                    )
                  : _TabButton(
                      item: _items[i],
                      focused: i == currentIndex,
                      onTap: () => _select(i),
                    ),
            ),
        ],
      ),
    );
  }

  void _select(int index) {
    HapticFeedback.selectionClick();
    onTap(index);
  }
}

class _TabButton extends StatefulWidget {
  const _TabButton({
    required this.item,
    required this.focused,
    required this.onTap,
  });

  final _TabItem item;
  final bool focused;
  final VoidCallback onTap;

  @override
  State<_TabButton> createState() => _TabButtonState();
}

class _TabButtonState extends State<_TabButton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 320),
    value: widget.focused ? 1 : 0,
  );

  @override
  void didUpdateWidget(_TabButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.focused != oldWidget.focused) {
      widget.focused ? _controller.forward() : _controller.reverse();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  // Rebuild on every tick so the tab losing focus also fades back to idle.
  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: widget.focused,
      label: widget.item.label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: widget.onTap,
        child: AnimatedBuilder(
          animation: _controller,
          builder: (context, _) {
            final t = _controller.value;
            final eased = Curves.easeOutBack.transform(t);
            final tint = Color.lerp(_idleTint, AppColors.blue, t)!;
            return Stack(
              alignment: Alignment.topCenter,
              children: [
                Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Container(
                      width: 46,
                      height: 30,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: Color.lerp(Colors.transparent, AppColors.sky, t),
                        borderRadius: BorderRadius.circular(AppRadius.pill),
                      ),
                      child: Transform.scale(
                        scale: 1 + 0.12 * eased,
                        child: Icon(
                          widget.focused
                              ? widget.item.activeIcon
                              : widget.item.icon,
                          size: 23,
                          color: tint,
                        ),
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      widget.item.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: t > 0.5 ? FontWeight.w800 : FontWeight.w600,
                        color: tint,
                      ),
                    ),
                  ],
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

// Raised round button in the centre of the bar.
class _FeaturedTab extends StatelessWidget {
  const _FeaturedTab({
    required this.item,
    required this.focused,
    required this.onTap,
  });

  final _TabItem item;
  final bool focused;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: focused,
      label: item.label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Stack(
          clipBehavior: Clip.none,
          alignment: Alignment.topCenter,
          children: [
            Positioned(
              top: -20,
              child: AnimatedScale(
                scale: focused ? 1.06 : 1,
                duration: const Duration(milliseconds: 250),
                curve: Curves.easeOutBack,
                child: Container(
                  width: 56,
                  height: 56,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [AppColors.blueBright, AppColors.blue],
                    ),
                    border: Border.all(color: Colors.white, width: 4),
                    boxShadow: [
                      BoxShadow(
                        color: AppColors.blue.withValues(
                          alpha: focused ? 0.45 : 0.3,
                        ),
                        blurRadius: focused ? 18 : 12,
                        offset: const Offset(0, 6),
                      ),
                    ],
                  ),
                  child: Icon(
                    focused ? item.activeIcon : item.icon,
                    color: Colors.white,
                    size: 24,
                  ),
                ),
              ),
            ),
            Positioned(
              bottom: 9,
              child: Text(
                item.label,
                maxLines: 1,
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: focused ? FontWeight.w800 : FontWeight.w700,
                  color: focused ? AppColors.blue : AppColors.navy,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
