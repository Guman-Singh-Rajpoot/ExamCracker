from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from django.db.models import Count
from django.utils.dateparse import parse_date

from ..models import CurrentAffair
from ..serializers import CurrentAffairSerializer
from ..permissions import IsAdminOrReadOnly


class CurrentAffairViewSet(viewsets.ModelViewSet):
    serializer_class = CurrentAffairSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        qs = CurrentAffair.objects.prefetch_related('topics').prefetch_related('questions')
        user = self.request.user
        is_admin = user.is_authenticated and user.is_admin_role
        if not is_admin:
            qs = qs.filter(is_published=True)

        date = parse_date(self.request.query_params.get('date') or '')
        if date:
            qs = qs.filter(event_date=date)
        date_from = parse_date(self.request.query_params.get('date_from') or '')
        if date_from:
            qs = qs.filter(event_date__gte=date_from)
        date_to = parse_date(self.request.query_params.get('date_to') or '')
        if date_to:
            qs = qs.filter(event_date__lte=date_to)
        month = self.request.query_params.get('month')  # YYYY-MM
        if month:
            try:
                year_str, mon_str = month.split('-')
                year, mon = int(year_str), int(mon_str)
                if not 1 <= mon <= 12:
                    raise ValueError
                qs = qs.filter(event_date__year=year, event_date__month=mon)
            except ValueError:
                pass
        topic = self.request.query_params.get('topic')
        if topic:
            try:
                qs = qs.filter(topics__id=int(topic))
            except (TypeError, ValueError):
                pass
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(title__icontains=search)
        return qs.order_by('-event_date', '-id').distinct()

    @action(detail=False, methods=['get'])
    def archive(self, request):
        """Distinct dates that have published current affairs + item counts."""
        rows = (
            CurrentAffair.objects.filter(is_published=True)
            .values('event_date')
            .annotate(count=Count('id'))
            .order_by('-event_date')
        )
        return Response([{'date': r['event_date'].isoformat(), 'count': r['count']} for r in rows])

    @action(detail=False, methods=['get'])
    def today(self, request):
        from django.utils import timezone
        today = timezone.localdate()
        qs = self.get_queryset().filter(event_date=today)
        return Response(CurrentAffairSerializer(qs, many=True).data)
