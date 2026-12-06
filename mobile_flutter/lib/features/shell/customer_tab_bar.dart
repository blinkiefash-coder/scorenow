import 'package:flutter/material.dart';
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
    Icons.trending_up_outlined,
    Icons.trending_up_rounded,
  ),
  _TabItem('Payments', Icons.payments_outlined, Icons.payments_rounded),
  _TabItem('Profile', Icons.person_outline_rounded, Icons.person_rounded),
];

const _idleTint = Color(0xFF8D98A9);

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
      height: 64 + bottomInset,
      padding: EdgeInsets.only(
        top: 7,
        bottom: bottomInset < 8 ? 8 : bottomInset,
      ),
      decoration: BoxDecoration(
        color: Colors.white,
        border: const Border(top: BorderSide(color: AppColors.line)),
        boxShadow: [
          BoxShadow(
            color: const Color(0x1417315F),
            blurRadius: 20,
            offset: const Offset(0, -6),
          ),
        ],
      ),
      child: Row(
        children: [
          for (var i = 0; i < _items.length; i++)
            Expanded(
              child: _TabButton(
                item: _items[i],
                focused: i == currentIndex,
                onTap: () => onTap(i),
              ),
            ),
        ],
      ),
    );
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
  late AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
    );
    if (widget.focused) _controller.forward();
  }

  @override
  void didUpdateWidget(_TabButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.focused && !oldWidget.focused) {
      _controller.forward();
    } else if (!widget.focused && oldWidget.focused) {
      _controller.reverse();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  // Rebuild on every animation tick so the tab losing focus also fades back to idle.
  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) => _buildTab(),
    );
  }

  Widget _buildTab() {
    final tint =
        Color.lerp(_idleTint, AppColors.blue, _controller.value) ?? _idleTint;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: widget.onTap,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          ScaleTransition(
            scale: Tween<double>(begin: 1.0, end: 1.1).animate(
              CurvedAnimation(parent: _controller, curve: Curves.easeOut),
            ),
            child: Container(
              width: 40,
              height: 28,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: Color.lerp(
                  Colors.transparent,
                  const Color(0xFFEAF1FF),
                  _controller.value,
                ),
                borderRadius: BorderRadius.circular(AppRadius.sm),
              ),
              child: Icon(
                widget.focused ? widget.item.activeIcon : widget.item.icon,
                size: 24,
                color: tint,
              ),
            ),
          ),
          const SizedBox(height: 2),
          Text(
            widget.item.label,
            style: TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.w700,
              color: tint,
            ),
          ),
        ],
      ),
    );
  }
}
